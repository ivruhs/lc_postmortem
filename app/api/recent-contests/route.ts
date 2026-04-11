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
    const keys = (await redis.keys("contest:*:status")) ?? [];

    // Extract slugs from keys like "contest:weekly-contest-430:status"
    const unique = keys.map((key) => key.split(":")[1]);

    // Sort descending by putting higher numbers first, or just alphabetically descending
    unique.sort((a, b) => {
      const [, aType, aNum] = a.match(/(weekly|biweekly)-contest-(\d+)/) || [];
      const [, bType, bNum] = b.match(/(weekly|biweekly)-contest-(\d+)/) || [];
      if (aNum && bNum) return parseInt(bNum) - parseInt(aNum);
      return b.localeCompare(a);
    });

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
