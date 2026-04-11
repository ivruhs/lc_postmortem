// app/api/admin/index/route.ts
// Triggers full indexing for a contest. Requires ADMIN_SECRET.
// Sampling mode removed — we always fetch complete data.

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export async function POST(req: NextRequest) {
    const secret = req.headers.get("x-admin-secret");
    if (!secret || secret !== process.env.ADMIN_SECRET) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { slug } = (await req.json()) as { slug: string };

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
                message: "Already indexing. Check progress below.",
            });
        }

        await redis.set(`contest:${contestSlug}:status`, "indexing");

        // Run full indexing (fire-and-forget)
        const { indexContest } = await import("@/worker/cron-indexer");
        indexContest(contestSlug).catch((err) => {
            console.error(`[admin] Full index failed for ${contestSlug}:`, err);
            try {
                redis.del(`contest:${contestSlug}:status`);
                redis.del(`contest:${contestSlug}:indexProgress`);
            } catch {}
        });

        return NextResponse.json({
            ok: true,
            message: `Full indexing started for ${contestSlug}. Takes 5-15 minutes.`,
        });
    } catch (err: any) {
        console.error("[admin/index] Error:", err);
        return NextResponse.json(
            { error: err.message || "Internal error" },
            { status: 500 },
        );
    }
}
