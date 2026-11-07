// lib/history.ts
// A user's rated-contest history from LeetCode, normalized and cached.

import { fetchUserContestProfile } from "@/lib/leetcode";
import { cacheGet, cacheSet } from "@/lib/storage";

export interface ContestHistoryEntry {
  contestTitle: string;
  contestSlug: string;
  startTime: number;
  rank: number;
  rating: number;
  delta: number | null;
  problemsSolved: number;
  totalProblems: number;
  finishTimeInSeconds: number | null;
}

export interface HistoryPayload {
  username: string;
  avatar: string | null;
  realName: string | null;
  badge: string | null;
  globalRanking: number | null;
  topPercentage: number | null;
  entries: ContestHistoryEntry[]; // oldest → newest
  currentRating: number | null;
  peakRating: number | null;
  totalContests: number;
  biggestJump: number | null;
  averageRank: number | null; // last 10
  fullSolves: number;
}

export function titleToSlug(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, "-");
}

/**
 * @returns the payload, `"not_found"` if LeetCode has no such user, or `null`
 *          if LeetCode could not be reached.
 */
export async function getUserHistory(
  username: string,
): Promise<HistoryPayload | "not_found" | null> {
  const key = `user:${username.toLowerCase()}:history:v3`;
  const cached = await cacheGet<HistoryPayload>(key);
  if (cached) return cached;

  let profile;
  try {
    profile = await fetchUserContestProfile(username);
  } catch {
    return null;
  }
  if (!profile.exists) return "not_found";

  const attended = (profile.history ?? [])
    // LeetCode marks registered-but-absent contests as attended with rank 0.
    .filter((h) => h.attended && h.ranking > 0)
    .sort((a, b) => a.contest.startTime - b.contest.startTime);

  const entries: ContestHistoryEntry[] = attended.map((h, i) => {
    const prev = i > 0 ? attended[i - 1].rating : 1500; // LeetCode's starting rating
    return {
      contestTitle: h.contest.title,
      contestSlug: titleToSlug(h.contest.title),
      startTime: h.contest.startTime,
      rank: h.ranking ?? 0,
      rating: Math.round(h.rating * 100) / 100,
      delta: Math.round((h.rating - prev) * 100) / 100,
      problemsSolved: h.problemsSolved ?? 0,
      totalProblems: h.totalProblems ?? 0,
      finishTimeInSeconds: h.finishTimeInSeconds ?? null,
    };
  });

  const ratings = entries.map((e) => e.rating);
  const deltas = entries.map((e) => e.delta).filter((d): d is number => d !== null);
  const last10 = entries.slice(-10).filter((e) => e.rank > 0);

  const payload: HistoryPayload = {
    username,
    avatar: profile.avatar,
    realName: profile.realName && profile.realName !== username ? profile.realName : null,
    badge: profile.ranking?.badge?.name ?? null,
    globalRanking: profile.ranking?.globalRanking ?? null,
    topPercentage: profile.ranking?.topPercentage ?? null,
    entries,
    currentRating: profile.ranking?.rating
      ? Math.round(profile.ranking.rating)
      : ratings.length
        ? Math.round(ratings[ratings.length - 1])
        : null,
    peakRating: ratings.length ? Math.round(Math.max(...ratings)) : null,
    totalContests: entries.length,
    biggestJump: deltas.length ? Math.max(...deltas) : null,
    averageRank: last10.length
      ? Math.round(last10.reduce((s, e) => s + e.rank, 0) / last10.length)
      : null,
    fullSolves: entries.filter((e) => e.totalProblems > 0 && e.problemsSolved === e.totalProblems).length,
  };

  await cacheSet(key, payload, 30 * 60);
  return payload;
}

/** Rating change for one contest — LeetCode publishes it a few days after the round. */
export async function getContestRatingChange(
  username: string,
  contestTitle: string,
  contestStart: number,
) {
  const h = await getUserHistory(username);
  if (!h || h === "not_found") return null;
  const idx = h.entries.findIndex((e) => e.contestTitle === contestTitle);
  if (idx < 0) {
    // LeetCode usually publishes ratings within ~3 days. After that (or once a
    // later contest is rated) a missing entry means the round wasn't rated for them.
    const later = h.entries.some((e) => e.startTime > contestStart);
    const stale = Date.now() / 1000 - contestStart > 4 * 86400;
    return { status: later || stale ? ("unrated" as const) : ("pending" as const) };
  }
  const e = h.entries[idx];
  return {
    status: "final" as const,
    rating: e.rating,
    delta: e.delta,
    previous: idx > 0 ? h.entries[idx - 1].rating : 1500,
  };
}
