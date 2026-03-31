// app/api/admin/contests/route.ts
// Returns all indexed contests with their status. Requires ADMIN_SECRET.

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export async function GET(req: NextRequest) {
    const secret = req.headers.get("x-admin-secret");
    if (!secret || secret !== process.env.ADMIN_SECRET) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        // Get all contests from the recent list (up to 100)
        const slugs = (await redis.lrange("recent:contests", 0, 99)) ?? [];
        const unique = [...new Set(slugs)];

        const contests: { slug: string; status: string }[] = [];
        for (const slug of unique) {
            const status = await redis.get(`contest:${slug}:status`);
            if (status) {
                contests.push({ slug, status: String(status) });
            }
        }

        return NextResponse.json({ contests });
    } catch (err: any) {
        return NextResponse.json(
            { contests: [], error: err.message },
            { status: 500 },
        );
    }
}
