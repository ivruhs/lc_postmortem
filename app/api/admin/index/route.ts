// app/api/admin/index/route.ts
// Triggers full indexing or sampling for a contest. Requires ADMIN_SECRET.
// Does NOT modify any data fetching logic — just calls existing functions.

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export async function POST(req: NextRequest) {
    const secret = req.headers.get("x-admin-secret");
    if (!secret || secret !== process.env.ADMIN_SECRET) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { slug, mode } = (await req.json()) as {
            slug: string;
            mode: "full" | "sampled";
        };

        if (!slug?.trim()) {
            return NextResponse.json(
                { error: "Contest slug is required" },
                { status: 400 },
            );
        }

        const contestSlug = slug.trim().toLowerCase();

        // Verify the contest exists on LeetCode
        try {
            const { fetchContestInfo } = await import("@/lib/leetcode");
            await fetchContestInfo(contestSlug);
        } catch {
            return NextResponse.json(
                { error: `Contest "${contestSlug}" not found on LeetCode.` },
                { status: 404 },
            );
        }

        // Check if already indexing
        const currentStatus = await redis.get(`contest:${contestSlug}:status`);
        if (currentStatus === "indexing") {
            return NextResponse.json({
                ok: true,
                message: "Already indexing/sampling. Check progress below.",
            });
        }

        await redis.set(`contest:${contestSlug}:status`, "indexing");

        if (mode === "full") {
            // Import and run the indexer (fire-and-forget)
            const { indexContest } = await import("@/worker/cron-indexer");
            indexContest(contestSlug).catch((err) => {
                console.error(`[admin] Full index failed for ${contestSlug}:`, err);
                redis.del(`contest:${contestSlug}:status`);
            });

            return NextResponse.json({
                ok: true,
                mode: "full",
                message: `Full indexing started for ${contestSlug}. Takes 5-15 minutes.`,
            });
        } else {
            // Sampled: run directly in-process (no BullMQ worker needed)
            (async () => {
                try {
                    const { fetchContestInfo, fetchRankingPage, fetchAllProblemTags } =
                        await import("@/lib/leetcode");
                    const { pacedFetch } = await import("@/lib/pacing");
                    const { detectScoreTiers, selectSamplePages } = await import(
                        "@/lib/sampling"
                    );

                    await redis.set(
                        `contest:${contestSlug}:indexProgress`,
                        JSON.stringify({ pct: 5, page: 0, total: 0 }),
                    );

                    const contestInfo = await fetchContestInfo(contestSlug);
                    const problemTags = await fetchAllProblemTags(contestInfo.questions);

                    const firstPage = await fetchRankingPage(contestSlug, 1);
                    const totalPages = Math.ceil(firstPage.totalParticipants / 25);

                    await redis.set(
                        `contest:${contestSlug}:indexProgress`,
                        JSON.stringify({ pct: 15, page: 0, total: totalPages }),
                    );

                    const tiers = await detectScoreTiers(contestSlug, totalPages);
                    const samplePages = selectSamplePages(tiers, totalPages, 200);
                    samplePages.sort((a, b) => a - b);

                    const allParticipants = [...firstPage.participants];
                    for (let i = 0; i < samplePages.length; i++) {
                        if (samplePages[i] === 1) continue;
                        const pct = 20 + Math.round((i / samplePages.length) * 70);
                        await redis.set(
                            `contest:${contestSlug}:indexProgress`,
                            JSON.stringify({ pct, page: i + 1, total: samplePages.length }),
                        );
                        const result = await pacedFetch(() =>
                            fetchRankingPage(contestSlug, samplePages[i]),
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
                        `contest:${contestSlug}:sampled`,
                        JSON.stringify(dataset),
                        { ex: 60 * 60 * 24 * 7 },
                    );
                    await redis.set(`contest:${contestSlug}:status`, "sampled", {
                        ex: 60 * 60 * 24 * 7,
                    });

                    // Add to recent contests list
                    await redis.lpush("recent:contests", contestSlug);

                    console.log(`[admin] Sampling complete for ${contestSlug}`);
                } catch (err) {
                    console.error(`[admin] Sampling failed for ${contestSlug}:`, err);
                    await redis.del(`contest:${contestSlug}:status`);
                }
            })();

            return NextResponse.json({
                ok: true,
                mode: "sampled",
                message: `Sampling started for ${contestSlug}. ~200 pages, takes 2-3 minutes.`,
            });
        }
    } catch (err: any) {
        console.error("[admin/index] Error:", err);
        return NextResponse.json(
            { error: err.message || "Internal error" },
            { status: 500 },
        );
    }
}
