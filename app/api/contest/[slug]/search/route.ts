// GET /api/contest/:slug/search?q=tour — username autocomplete within a contest.
import { NextRequest, NextResponse } from "next/server";
import { getDataset } from "@/lib/storage";
import { searchParticipants } from "@/lib/showcase";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 40);
  if (q.trim().length < 2) return NextResponse.json({ results: [] });
  const ds = await getDataset(slug);
  if (!ds) return NextResponse.json({ error: "contest_not_indexed" }, { status: 404 });
  return NextResponse.json(
    { results: searchParticipants(ds, q) },
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" } },
  );
}
