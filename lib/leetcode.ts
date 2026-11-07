// lib/leetcode.ts
// Thin client for LeetCode's public GraphQL + contest-ranking endpoints.

import { ContestInfo, Participant } from "../types";

const LEETCODE_GRAPHQL = "https://leetcode.com/graphql";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export const PAGE_SIZE = 25;

/** Raised when LeetCode / Cloudflare refuses a request (403, 429, HTML challenge). */
export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RateLimitError";
  }
}

async function fetchLeetCode<T>(
  query: string,
  variables: Record<string, unknown>,
  { allowPartial = false } = {},
): Promise<T> {
  const res = await fetch(LEETCODE_GRAPHQL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com",
      "User-Agent": UA,
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 403 || res.status === 429) {
    throw new RateLimitError(`LeetCode GraphQL ${res.status}`);
  }
  if (!res.ok) throw new Error(`LeetCode GraphQL error: ${res.status}`);
  const json = await res.json();
  // Some queries (e.g. an unknown user) return useful nulls alongside errors.
  if (json.errors && !(allowPartial && json.data))
    throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data as T;
}

// ── Ranking pages ────────────────────────────────────────────────────────────

interface RawSubmission {
  date: number;
  fail_count: number;
  status?: number;
}

interface RawRankRow {
  username: string;
  user_slug?: string;
  rank: number;
  score: number;
  finish_time: number;
  submissions?: Record<string, RawSubmission>;
}

interface RawRankingPage {
  user_num: number;
  total_rank: RawRankRow[];
  /** Legacy (≤2025) shape kept submissions in a parallel array. */
  submissions?: Record<string, RawSubmission>[];
}

export interface RankingPage {
  totalParticipants: number;
  participants: Participant[];
}

/**
 * Parse one ranking page. Handles both the current shape (submissions nested in
 * each row, accepted-only, 0-based `rank`) and the legacy shape (parallel
 * `submissions` array with a `status` field).
 *
 * Rank is derived from the row's position, which is exact and independent of
 * whether the API is 0- or 1-based.
 */
export function parseRankingPage(data: RawRankingPage, page: number): RankingPage {
  const participants: Participant[] = data.total_rank.map((row, index) => {
    const rawSubs = row.submissions ?? data.submissions?.[index] ?? {};
    const submissions = Object.entries(rawSubs)
      .map(([questionId, s]) => ({
        problemSlug: questionId,
        status: s.status ?? 10, // current API only lists accepted problems
        timestamp: s.date,
        failCount: s.fail_count ?? 0,
      }))
      .filter((s) => s.status === 10);
    // `user_slug` is the unique handle (leetcode.com/u/<slug>); `username` is
    // now a non-unique display name. Fall back for the legacy shape.
    const handle = row.user_slug || row.username;
    return {
      rank: (page - 1) * PAGE_SIZE + index + 1,
      username: handle,
      ...(row.username && row.username !== handle
        ? { displayName: row.username }
        : {}),
      score: row.score,
      finishTime: row.finish_time,
      submissions,
    };
  });
  return { totalParticipants: data.user_num, participants };
}

/** Fetch one page of the global leaderboard. Throws RateLimitError when blocked. */
export async function fetchRankingPage(
  contestSlug: string,
  page: number,
): Promise<RankingPage> {
  const url = `https://leetcode.com/contest/api/ranking/${contestSlug}/?pagination=${page}&region=global`;
  const { gotScraping } = await import("got-scraping");

  const response = await gotScraping.get(url, {
    responseType: "text",
    throwHttpErrors: false,
    timeout: { request: 20_000 },
    headers: {
      Referer: `https://leetcode.com/contest/${contestSlug}/ranking/`,
      Accept: "application/json, text/javascript, */*; q=0.01",
      "X-Requested-With": "XMLHttpRequest",
    },
  });

  if (response.statusCode === 403 || response.statusCode === 429) {
    throw new RateLimitError(`Ranking page ${page}: HTTP ${response.statusCode}`);
  }
  if (response.statusCode !== 200) {
    throw new Error(`Ranking page ${page}: HTTP ${response.statusCode}`);
  }

  let data: RawRankingPage;
  try {
    data = JSON.parse(response.body as string);
  } catch {
    // Cloudflare challenge pages come back as HTML with a 200.
    throw new RateLimitError(`Ranking page ${page}: non-JSON response`);
  }
  if (!data || !Array.isArray(data.total_rank)) {
    throw new Error(`Ranking page ${page}: unexpected payload`);
  }
  return parseRankingPage(data, page);
}

// ── Contest metadata ─────────────────────────────────────────────────────────

export async function fetchContestInfo(
  contestSlug: string,
): Promise<ContestInfo> {
  const query = `
    query getContest($contestSlug: String!) {
      contest(titleSlug: $contestSlug) {
        title startTime duration
        questions { title titleSlug credit questionId }
      }
    }
  `;
  const data = await fetchLeetCode<{ contest: ContestInfo | null }>(query, {
    contestSlug,
  });
  if (!data.contest || !data.contest.questions?.length) {
    throw new Error(`Contest "${contestSlug}" not found`);
  }
  return data.contest;
}

export async function fetchProblemTags(titleSlug: string) {
  const query = `
    query getProblem($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        topicTags { name slug }
        difficulty
      }
    }
  `;
  const data = await fetchLeetCode<{
    question: { topicTags: { name: string }[]; difficulty: string } | null;
  }>(query, { titleSlug });
  return data.question ?? { topicTags: [], difficulty: "Unknown" };
}

/** Fetch tags for all contest problems in parallel. */
export async function fetchAllProblemTags(questions: ContestInfo["questions"]) {
  const tags = await Promise.all(
    questions.map((q) => fetchProblemTags(q.titleSlug)),
  );
  return Object.fromEntries(
    questions.map((q, i) => [
      q.questionId,
      {
        topicTags: tags[i].topicTags.map((t) => ({ name: t.name })),
        difficulty: tags[i].difficulty,
      },
    ]),
  );
}

export interface PastContest {
  title: string;
  titleSlug: string;
  startTime: number;
}

/** Most recent finished contests, newest first. */
export async function fetchPastContests(count = 10): Promise<PastContest[]> {
  const query = `
    query past($pageNo: Int, $numPerPage: Int) {
      pastContests(pageNo: $pageNo, numPerPage: $numPerPage) {
        data { title titleSlug startTime }
      }
    }
  `;
  const data = await fetchLeetCode<{ pastContests: { data: PastContest[] } }>(
    query,
    { pageNo: 1, numPerPage: count },
  );
  return data.pastContests.data;
}

// ── User history ─────────────────────────────────────────────────────────────

export interface RawHistoryEntry {
  attended: boolean;
  rating: number;
  ranking: number;
  problemsSolved: number;
  totalProblems: number;
  finishTimeInSeconds: number;
  trendDirection: string;
  contest: { title: string; startTime: number };
}

export interface UserContestProfile {
  history: RawHistoryEntry[] | null;
  ranking: {
    rating: number;
    globalRanking: number;
    totalParticipants: number;
    topPercentage: number;
    attendedContestsCount: number;
    badge: { name: string } | null;
  } | null;
  avatar: string | null;
  realName: string | null;
  exists: boolean;
}

export async function fetchUserContestProfile(
  username: string,
): Promise<UserContestProfile> {
  const query = `
    query userContest($username: String!) {
      matchedUser(username: $username) {
        username
        profile { userAvatar realName }
      }
      userContestRanking(username: $username) {
        rating globalRanking totalParticipants topPercentage attendedContestsCount
        badge { name }
      }
      userContestRankingHistory(username: $username) {
        attended rating ranking problemsSolved totalProblems
        finishTimeInSeconds trendDirection
        contest { title startTime }
      }
    }
  `;
  const data = await fetchLeetCode<{
    matchedUser: { profile: { userAvatar: string; realName: string } } | null;
    userContestRanking: UserContestProfile["ranking"];
    userContestRankingHistory: RawHistoryEntry[] | null;
  }>(query, { username }, { allowPartial: true });
  return {
    exists: data.matchedUser !== null,
    avatar: data.matchedUser?.profile?.userAvatar ?? null,
    realName: data.matchedUser?.profile?.realName || null,
    ranking: data.userContestRanking ?? null,
    history: data.userContestRankingHistory ?? null,
  };
}
