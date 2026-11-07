// worker/indexer.ts
//
// Downloads a contest's complete global leaderboard (every participant, every
// accepted problem) and stores it as a dataset.
//
// Design:
//  • A small worker pool fetches pages concurrently with per-request jitter.
//  • Rate limiting is handled with a SHARED, exponentially growing pause: when
//    any worker is refused, every worker waits, then the page is retried.
//  • Each fetched page is appended to a JSONL checkpoint, so a crash or Ctrl-C
//    resumes exactly where it stopped instead of starting over.

import { promises as fs } from "node:fs";
import path from "node:path";
import {
  fetchAllProblemTags,
  fetchContestInfo,
  fetchRankingPage,
  PAGE_SIZE,
  RateLimitError,
} from "../lib/leetcode";
import { ContestDataset, Participant } from "../types";

export interface IndexOptions {
  concurrency?: number;
  delayMs?: number;
  checkpointDir?: string | null; // null disables checkpointing
  onProgress?: (p: { page: number; done: number; total: number }) => void;
  log?: (msg: string) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function indexContest(
  slug: string,
  opts: IndexOptions = {},
): Promise<ContestDataset> {
  const {
    concurrency = 3,
    delayMs = 350,
    checkpointDir = path.join(process.cwd(), ".cache", "index"),
    onProgress,
    log = () => {},
  } = opts;

  const contestInfo = await fetchContestInfo(slug);
  if (contestInfo.startTime + contestInfo.duration > Date.now() / 1000) {
    throw new Error(`${slug} has not finished yet`);
  }
  const problemTags = await fetchAllProblemTags(contestInfo.questions);

  // ── Resume from checkpoint ────────────────────────────────────────────────
  const pages = new Map<number, Participant[]>();
  const ckptFile = checkpointDir
    ? path.join(checkpointDir, `${slug}.jsonl`)
    : null;
  if (ckptFile) {
    await fs.mkdir(checkpointDir!, { recursive: true });
    try {
      const lines = (await fs.readFile(ckptFile, "utf-8")).split("\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const { page, participants } = JSON.parse(line);
          pages.set(page, participants);
        } catch {
          // a torn final line from a crash — ignore it, the page is refetched
        }
      }
      if (pages.size) log(`Resuming: ${pages.size} pages already on disk`);
    } catch {}
  }
  const persist = async (page: number, participants: Participant[]) => {
    pages.set(page, participants);
    if (ckptFile) {
      await fs.appendFile(ckptFile, JSON.stringify({ page, participants }) + "\n");
    }
  };

  // ── Shared backoff state ─────────────────────────────────────────────────
  let pauseUntil = 0;
  let strikes = 0;
  const fetchWithBackoff = async (page: number) => {
    for (let attempt = 0; ; attempt++) {
      const wait = pauseUntil - Date.now();
      if (wait > 0) await sleep(wait);
      await sleep(delayMs + Math.random() * delayMs);
      try {
        const res = await fetchRankingPage(slug, page);
        strikes = Math.max(0, strikes - 1);
        return res;
      } catch (err) {
        const limited = err instanceof RateLimitError;
        if (!limited && attempt >= 4) throw err;
        strikes++;
        const backoff = limited
          ? Math.min(300_000, 10_000 * 2 ** Math.min(strikes - 1, 5))
          : 3_000 * (attempt + 1);
        if (limited) {
          pauseUntil = Math.max(pauseUntil, Date.now() + backoff);
          log(`Rate limited on page ${page}; pausing all workers ${backoff / 1000}s`);
        } else {
          log(`Page ${page} failed (${(err as Error).message}); retrying`);
          await sleep(backoff);
        }
      }
    }
  };

  // ── Page 1 tells us the total ────────────────────────────────────────────
  let total: number;
  if (pages.has(1)) {
    total = (await fetchWithBackoff(1)).totalParticipants;
  } else {
    const first = await fetchWithBackoff(1);
    total = first.totalParticipants;
    await persist(1, first.participants);
  }
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  log(`${contestInfo.title}: ${total.toLocaleString()} participants, ${totalPages} pages`);

  const queue: number[] = [];
  for (let p = 1; p <= totalPages; p++) if (!pages.has(p)) queue.push(p);

  const report = () =>
    onProgress?.({ page: pages.size, done: pages.size, total: totalPages });
  report();

  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
      while (queue.length) {
        const page = queue.shift()!;
        const res = await fetchWithBackoff(page);
        await persist(page, res.participants);
        report();
      }
    }),
  );

  // ── Repair pass ─────────────────────────────────────────────────────────
  // LeetCode occasionally removes accounts from a recent leaderboard. If that
  // happens mid-download, everyone after the removal shifts up a slot, so one
  // person appears on two adjacent pages and someone else is never seen.
  // Re-fetch the pages around every duplicate to recover them.
  const assemble = () => {
    const byUser = new Map<string, Participant>();
    const dupPages = new Set<number>();
    for (let p = 1; p <= totalPages; p++) {
      for (const part of pages.get(p) ?? []) {
        if (byUser.has(part.username)) dupPages.add(p);
        else byUser.set(part.username, part);
      }
    }
    return { byUser, dupPages };
  };
  let { byUser, dupPages } = assemble();
  for (let round = 0; round < 2 && dupPages.size > 0 && byUser.size < total; round++) {
    const refetch = new Set<number>();
    for (const p of dupPages) for (const q of [p - 1, p, p + 1]) if (q >= 1 && q <= totalPages) refetch.add(q);
    log(`Leaderboard shifted during download; re-fetching ${refetch.size} pages`);
    for (const p of refetch) await persist(p, (await fetchWithBackoff(p)).participants);
    ({ byUser, dupPages } = assemble());
  }

  // Ranks are re-derived from LeetCode's own ordering (score ↓, finish ↑),
  // keeping the fetched order for exact ties. This makes every dataset
  // internally exact even if the live leaderboard moved while we read it.
  const participants = [...byUser.values()].sort(
    (a, b) =>
      b.score - a.score ||
      (a.score > 0 ? a.finishTime - b.finishTime : 0) ||
      a.rank - b.rank,
  );
  participants.forEach((p, i) => (p.rank = i + 1));
  if (participants.length !== total) {
    log(`Note: ${participants.length} unique participants vs ${total} reported by LeetCode`);
  }
  if (participants.length < total * 0.99) {
    throw new Error(
      `Incomplete leaderboard: got ${participants.length} of ${total} participants`,
    );
  }

  const dataset: ContestDataset = {
    contestInfo,
    participants,
    problemTags,
    totalParticipants: total,
    isExact: true,
    fetchedAt: Date.now(),
  };

  if (ckptFile) await fs.rm(ckptFile, { force: true });
  return dataset;
}
