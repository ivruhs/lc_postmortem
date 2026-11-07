// GET /api/contest/:slug/rating?user=… — official rating change, from the
// user's LeetCode contest history (published a few days after the contest).
import { NextRequest, NextResponse } from "next/server";
import { getContestSummary } from "@/lib/storage";
import { getContestRatingChange } from "@/lib/history";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = req.nextUrl.searchParams.get("user")?.trim();
  if (!user) return NextResponse.json({ error: "?user= is required" }, { status: 400 });
  const summary = await getContestSummary(slug);
  if (!summary) return NextResponse.json({ error: "contest_not_indexed" }, { status: 404 });
  const change = await getContestRatingChange(user, summary.title, summary.startTime);
  if (!change) return NextResponse.json({ status: "unavailable" });
  return NextResponse.json(change, {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" },
  });
}
