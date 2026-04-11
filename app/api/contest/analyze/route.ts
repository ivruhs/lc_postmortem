// app/api/contest/analyze/route.ts
// Handles contest analysis requests. If data exists, computes analysis.
// If not, triggers full indexing via cron-indexer (no sampling).

import { NextRequest, NextResponse } from "next/server";
import { redis, getCompressed } from "@/lib/redis";
import { computeContestAnalysis } from "@/lib/compute";
import { ContestDataset } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, contestSlug } = body as {
      username: string;
      contestSlug: string;
    };

    if (!username?.trim() || !contestSlug?.trim()) {
      return NextResponse.json(
        { error: "username and contestSlug are required" },
        { status: 400 },
      );
    }

    const slug = contestSlug.trim().toLowerCase();
    const user = username.trim();

    // ── 1. Check contest-level status ───────────────────────────────────────
    const status = await redis.get(`contest:${slug}:status`);

    // ── Case: fully indexed ─────────────────────────────────────────────────
    if (status === "ready") {
      const dataset = await getCompressed<ContestDataset>(`contest:${slug}:full`);
      if (!dataset) {
        return NextResponse.json(
          { error: "Dataset missing despite ready status. Try again." },
          { status: 503 },
        );
      }

      let analysis;
      try {
        analysis = computeContestAnalysis(dataset, user);
      } catch (e: any) {
        if (e.message?.includes("not found in dataset")) {
          return NextResponse.json(
            {
              status: "error",
              error:
                "User not found in the dataset for this contest. " +
                "Check your username and try again.",
            },
            { status: 200 },
          );
        }
        throw e;
      }

      // No per-user analysis cache — each analysis is ~1.4 MB due to
      // precomputedScores (40K entries). Recomputing from the compressed
      // dataset (~1 MB) takes ~800ms, which is fast enough.
      return NextResponse.json({ status: "ready", data: analysis });
    }

    // ── Case: cron indexer currently running ────────────────────────────────
    if (status === "indexing") {
      const progressRaw = await redis.get(`contest:${slug}:indexProgress`);
      const progress = progressRaw
        ? typeof progressRaw === "string"
          ? JSON.parse(progressRaw)
          : progressRaw
        : { pct: 0, page: 0, total: 0 };

      return NextResponse.json({ status: "indexing", progress });
    }

    // ── Case: no data at all — trigger full indexing ────────────────────────
    // First verify the contest exists on LeetCode
    try {
      const { fetchContestInfo } = await import("@/lib/leetcode");
      await fetchContestInfo(slug);
    } catch {
      return NextResponse.json(
        {
          status: "error",
          error: `Contest not found: "${contestSlug}". Check the slug (e.g. weekly-contest-493).`,
        },
        { status: 200 },
      );
    }

    // Mark as indexing and run full indexing (fire-and-forget)
    await redis.set(`contest:${slug}:status`, "indexing");

    (async () => {
      try {
        const { indexContest } = await import("@/worker/cron-indexer");
        await indexContest(slug);
      } catch (err) {
        console.error(`[analyze] Full indexing failed for ${slug}:`, err);
        try {
          await redis.del(`contest:${slug}:status`);
          await redis.del(`contest:${slug}:indexProgress`);
        } catch {}
      }
    })();

    // Return immediately — home page will show indexing progress
    return NextResponse.json({ status: "indexing", progress: { pct: 0, page: 0, total: 0 } });
  } catch (err: any) {
    console.error("[analyze] Unhandled error:", err);
    return NextResponse.json(
      {
        status: "error",
        error:
          "LeetCode API temporarily unavailable. Try again in a few minutes.",
      },
      { status: 503 },
    );
  }
}
