// app/api/contest/analyze/route.ts

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";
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

    // ── 1. Check for a cached per-user analysis result ─────────────────────
    const cacheKey = `contest:${slug}:analysis:${user}`;
    const cachedRaw = await redis.get(cacheKey);
    if (cachedRaw) {
      const cached =
        typeof cachedRaw === "string" ? JSON.parse(cachedRaw) : cachedRaw;
      return NextResponse.json({ status: "ready", data: cached });
    }

    // ── 2. Check contest-level status ───────────────────────────────────────
    const status = await redis.get(`contest:${slug}:status`);

    // ── Case: fully indexed by cron ─────────────────────────────────────────
    if (status === "ready") {
      const datasetRaw = await redis.get(`contest:${slug}:full`);
      if (!datasetRaw) {
        return NextResponse.json(
          { error: "Dataset missing despite ready status. Try again." },
          { status: 503 },
        );
      }
      const dataset: ContestDataset =
        typeof datasetRaw === "string"
          ? JSON.parse(datasetRaw)
          : (datasetRaw as ContestDataset);

      let analysis;
      try {
        analysis = computeContestAnalysis(dataset, user);
      } catch (e: any) {
        if (e.message?.includes("not found in dataset")) {
          return NextResponse.json(
            {
              status: "error",
              error:
                "Your rank was outside the sampled dataset for this contest. " +
                "Try a more recently indexed contest, or check your username.",
            },
            { status: 200 },
          );
        }
        throw e;
      }

      // Cache per-user analysis for 1 hour
      await redis.set(cacheKey, JSON.stringify(analysis), { ex: 3600 });

      return NextResponse.json({ status: "ready", data: analysis });
    }

    // ── Case: stratified sample available ──────────────────────────────────
    if (status === "sampled") {
      const datasetRaw = await redis.get(`contest:${slug}:sampled`);
      if (!datasetRaw) {
        return NextResponse.json(
          { error: "Sampled dataset missing. Please re-request." },
          { status: 503 },
        );
      }
      const dataset: ContestDataset =
        typeof datasetRaw === "string"
          ? JSON.parse(datasetRaw)
          : (datasetRaw as ContestDataset);

      let analysis;
      try {
        analysis = computeContestAnalysis(dataset, user);
      } catch (e: any) {
        if (e.message?.includes("not found in dataset")) {
          return NextResponse.json(
            {
              status: "error",
              error:
                "Your username was not captured in the sampled dataset. " +
                "This can happen if you ranked outside the sampled range. " +
                "Try re-indexing this contest from the admin panel with Full mode.",
            },
            { status: 200 },
          );
        }
        throw e;
      }

      await redis.set(cacheKey, JSON.stringify(analysis), { ex: 3600 });

      return NextResponse.json({ status: "sampled", data: analysis });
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

    // ── Case: no data at all — start sampling directly (no BullMQ) ─────────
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

    // Mark as indexing and run sampling in-process (fire-and-forget)
    await redis.set(`contest:${slug}:status`, "indexing");

    (async () => {
      try {
        const {
          fetchContestInfo,
          fetchRankingPage,
          fetchUserContestHistory,
          fetchAllProblemTags,
        } = await import("@/lib/leetcode");
        const { pacedFetch } = await import("@/lib/pacing");
        const { detectScoreTiers, selectSamplePages } = await import(
          "@/lib/sampling"
        );

        await redis.set(
          `contest:${slug}:indexProgress`,
          JSON.stringify({ pct: 5, page: 0, total: 0 }),
        );

        const contestInfo = await fetchContestInfo(slug);
        const problemTags = await fetchAllProblemTags(contestInfo.questions);

        const firstPage = await fetchRankingPage(slug, 1);
        const totalPages = Math.ceil(firstPage.totalParticipants / 25);

        // Try to find the user's page for neighborhood sampling
        let userPage: number | null = null;
        try {
          const userHistory = await fetchUserContestHistory(user);
          const contestEntry = userHistory.find(
            (h: any) => h.contest.title === contestInfo.title,
          );
          const userRank = contestEntry?.ranking ?? null;
          userPage = userRank ? Math.ceil(userRank / 25) : null;
        } catch {
          // User lookup failure is non-fatal for sampling
        }

        await redis.set(
          `contest:${slug}:indexProgress`,
          JSON.stringify({ pct: 15, page: 0, total: totalPages }),
        );

        const tiers = await detectScoreTiers(slug, totalPages);
        const samplePages = selectSamplePages(tiers, totalPages, 200);

        // Add user's neighborhood pages
        if (userPage) {
          const neighborhood = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]
            .map((offset) => userPage! + offset)
            .filter((p) => p >= 1 && p <= totalPages);
          neighborhood.forEach((p) => {
            if (!samplePages.includes(p)) samplePages.push(p);
          });
        }
        samplePages.sort((a, b) => a - b);

        const allParticipants = [...firstPage.participants];
        for (let i = 0; i < samplePages.length; i++) {
          if (samplePages[i] === 1) continue;
          const pct = 20 + Math.round((i / samplePages.length) * 70);
          await redis.set(
            `contest:${slug}:indexProgress`,
            JSON.stringify({ pct, page: i + 1, total: samplePages.length }),
          );
          const result = await pacedFetch(() =>
            fetchRankingPage(slug, samplePages[i]),
          );
          allParticipants.push(...result.participants);
        }

        const dataset = {
          contestInfo,
          participants: allParticipants,
          problemTags,
          totalParticipants: firstPage.totalParticipants,
          isExact: false,
          fetchedAt: Date.now(),
          scoreTiers: tiers,
        };

        await redis.set(
          `contest:${slug}:sampled`,
          JSON.stringify(dataset),
          { ex: 60 * 60 * 24 * 7 },
        );
        await redis.set(`contest:${slug}:status`, "sampled", {
          ex: 60 * 60 * 24 * 7,
        });
        await redis.lpush("recent:contests", slug);

        console.log(`[analyze] Sampling complete for ${slug}`);
      } catch (err) {
        console.error(`[analyze] Sampling failed for ${slug}:`, err);
        await redis.del(`contest:${slug}:status`);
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
