// app/api/contest/[slug]/status/route.ts
// Returns the current indexing status + progress for a contest.
// Used by the home page to poll when status === "indexing".

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const status = await redis.get(`contest:${slug}:status`);

    if (!status) {
      return NextResponse.json({ status: "not_found" });
    }

    if (status === "indexing") {
      const progressRaw = await redis.get(`contest:${slug}:indexProgress`);
      const progress = progressRaw
        ? typeof progressRaw === "string"
          ? JSON.parse(progressRaw)
          : progressRaw
        : { pct: 0, page: 0, total: 0 };

      return NextResponse.json({ status: "indexing", progress });
    }

    return NextResponse.json({ status });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
