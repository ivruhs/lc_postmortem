// app/api/user/[username]/history/route.ts
//
// Feature 4.9: Historical Contest Dashboard
// Single GraphQL call → returns per-contest stats + consistency score.

import { NextRequest, NextResponse } from "next/server";
import { fetchUserContestHistory } from "@/lib/leetcode";
import { redis } from "@/lib/redis";

export interface ContestHistoryEntry {
  contestTitle: string;
  contestSlug: string;
  startTime: number;
  rank: number;
  rating: number; // rating AFTER this contest
  oldRating: number | null; // rating BEFORE (previous contest's rating)
  delta: number | null;
  percentile: number | null; // (1 - rank/total) * 100, null if no total
  problemsSolved: number;
  totalProblems: number;
  finishTimeInSeconds: number | null;
}

export interface HistoryPayload {
  username: string;
  entries: ContestHistoryEntry[];
  currentRating: number | null;
  consistencyScore: number | null; // std dev of percentile over last 10 attended
  peakRating: number | null;
  totalContests: number;
}

function titleToSlug(title: string): string {
  return title.toLowerCase().replace(/\s+/g, "-");
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return +Math.sqrt(variance).toFixed(2);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;

  const key = `user:${username.toLowerCase()}:history`;

  // ── Cache (TTL: 30 min) ──────────────────────────────────────────────────
  try {
    const cached = await redis.get(key);
    if (cached) {
      const data =
        typeof cached === "string"
          ? JSON.parse(cached)
          : (cached as HistoryPayload);
      return NextResponse.json(data);
    }
  } catch { }

  // ── Fetch from LeetCode GraphQL ──────────────────────────────────────────
  let rawHistory: any[];
  try {
    rawHistory = await fetchUserContestHistory(username);
  } catch (e: any) {
    return NextResponse.json(
      { error: `LeetCode API error: ${e.message}` },
      { status: 503 },
    );
  }

  if (!Array.isArray(rawHistory) || rawHistory.length === 0) {
    return NextResponse.json({
      username,
      entries: [],
      currentRating: null,
      consistencyScore: null,
      peakRating: null,
      totalContests: 0,
    } satisfies HistoryPayload);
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
      percentile: null, // filled in below if we have totals
      problemsSolved: h.problemsSolved ?? 0,
      totalProblems: h.totalProblems ?? 0,
      finishTimeInSeconds: h.finishTimeInSeconds ?? null,
    };
  });

  // Consistency score = std dev of (rank / total) * 100 across last 10
  // LeetCode GraphQL doesn't return totalParticipants per contest, so we
  // use `rank` only for the std-dev of raw rank (a reasonable proxy).
  // If a future GraphQL change exposes totals, update here.
  const last10 = entries.slice(-10).filter((e) => e.rank > 0);
  const ranks = last10.map((e) => e.rank);
  const consistencyScore = ranks.length >= 2 ? stdDev(ranks) : null;

  const ratings = entries.map((e) => e.rating).filter((r) => r > 0);
  const currentRating = ratings.length > 0 ? ratings[ratings.length - 1] : null;
  const peakRating = ratings.length > 0 ? Math.max(...ratings) : null;

  const payload: HistoryPayload = {
    username,
    entries,
    currentRating,
    consistencyScore,
    peakRating,
    totalContests: entries.length,
  };

  // Cache 30 min
  try {
    await redis.set(key, JSON.stringify(payload), { ex: 30 * 60 });
  } catch { }

  return NextResponse.json(payload);
}
