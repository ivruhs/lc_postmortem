// app/api/recent-contests/route.ts
// Returns indexed contest slugs from Redis with their status (ready/sampled).

import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export interface IndexedContest {
  slug: string;
  status: "ready" | "sampled" | "indexing";
}

export async function GET() {
  try {
    const slugs = (await redis.lrange("recent:contests", 0, 19)) ?? [];

    // De-duplicate (list may have repeats)
    const unique = [...new Set(slugs)];

    // Fetch status for each
    const contests: IndexedContest[] = [];
    for (const slug of unique) {
      const status = await redis.get(`contest:${slug}:status`);
      if (status === "ready" || status === "sampled" || status === "indexing") {
        contests.push({ slug, status });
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
