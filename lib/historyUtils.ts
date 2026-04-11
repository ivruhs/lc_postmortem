// lib/historyUtils.ts
// Shared logic for contest history — used by both the API route and the page.

import { fetchUserContestHistory } from "@/lib/leetcode";
import { redis } from "@/lib/redis";

// ── Types (kept here so both route.ts and page.tsx can import from one place) ─

export interface ContestHistoryEntry {
  contestTitle: string;
  contestSlug: string;
  startTime: number;
  rank: number;
  rating: number;
  oldRating: number | null;
  delta: number | null;
  percentile: number | null;
  problemsSolved: number;
  totalProblems: number;
  finishTimeInSeconds: number | null;
}

export interface HistoryPayload {
  username: string;
  entries: ContestHistoryEntry[];
  currentRating: number | null;
  peakRating: number | null;
  totalContests: number;
  biggestJump: number | null;
  totalSolved: number;
  averageRank: number | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function titleToSlug(title: string): string {
  return title.toLowerCase().replace(/\s+/g, "-");
}

// ── Main function ─────────────────────────────────────────────────────────────

export async function getUserHistory(
  username: string,
): Promise<HistoryPayload | null> {
  const key = `user:${username.toLowerCase()}:history`;

  // ── Cache (TTL: 30 min) ────────────────────────────────────────────────────
  try {
    const cached = await redis.get(key);
    if (cached) {
      return typeof cached === "string"
        ? (JSON.parse(cached) as HistoryPayload)
        : (cached as HistoryPayload);
    }
  } catch {}

  // ── Fetch from LeetCode GraphQL ────────────────────────────────────────────
  let rawHistory: any[];
  try {
    rawHistory = await fetchUserContestHistory(username);
  } catch (e: any) {
    // Return null so callers can distinguish "API down" from "no contests"
    return null;
  }

  if (!Array.isArray(rawHistory) || rawHistory.length === 0) {
    return {
      username,
      entries: [],
      currentRating: null,
      peakRating: null,
      totalContests: 0,
      biggestJump: null,
      totalSolved: 0,
      averageRank: null,
    };
  }

  // Sort oldest→newest for delta computation
  const sorted = [...rawHistory]
    .filter((h) => h.attended)
    .sort((a, b) => a.contest.startTime - b.contest.startTime);

  const entries: ContestHistoryEntry[] = sorted.map((h, i) => {
    const prev = i > 0 ? sorted[i - 1] : null;
    const oldRating =
      prev && typeof prev.rating === "number" ? +prev.rating.toFixed(2) : null;
    const newRating =
      typeof h.rating === "number" ? +h.rating.toFixed(2) : null;
    const delta =
      newRating !== null && oldRating !== null
        ? +(newRating - oldRating).toFixed(2)
        : null;

    return {
      contestTitle: h.contest.title,
      contestSlug: titleToSlug(h.contest.title),
      startTime: h.contest.startTime,
      rank: h.ranking ?? 0,
      rating: newRating ?? 0,
      oldRating,
      delta,
      percentile: null,
      problemsSolved: h.problemsSolved ?? 0,
      totalProblems: h.totalProblems ?? 0,
      finishTimeInSeconds: h.finishTimeInSeconds ?? null,
    };
  });

  // ── Aggregate stats ────────────────────────────────────────────────────────
  const ratings = entries.map((e) => e.rating).filter((r) => r > 0);
  const currentRating = ratings.length > 0 ? ratings[ratings.length - 1] : null;
  const peakRating = ratings.length > 0 ? Math.max(...ratings) : null;

  const deltas = entries
    .map((e) => e.delta)
    .filter((d): d is number => d !== null);
  const biggestJump = deltas.length > 0 ? Math.max(...deltas) : null;

  const totalSolved = entries.reduce((sum, e) => sum + e.problemsSolved, 0);

  const last10 = entries.slice(-10).filter((e) => e.rank > 0);
  const averageRank =
    last10.length > 0
      ? +(last10.reduce((sum, e) => sum + e.rank, 0) / last10.length).toFixed(0)
      : null;

  const payload: HistoryPayload = {
    username,
    entries,
    currentRating,
    peakRating,
    totalContests: entries.length,
    biggestJump,
    totalSolved,
    averageRank,
  };

  // Cache 30 min
  try {
    await redis.set(key, JSON.stringify(payload), { ex: 30 * 60 });
  } catch {}

  return payload;
}
