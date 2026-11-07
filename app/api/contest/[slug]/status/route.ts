// GET /api/contest/:slug/status — "ready" | "indexing" (+progress) | "failed" | "not_indexed"
import { NextRequest, NextResponse } from "next/server";
import { getContestSummary, getIndexProgress } from "@/lib/storage";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (await getContestSummary(slug)) return NextResponse.json({ status: "ready" });
  const progress = await getIndexProgress(slug);
  if (progress) return NextResponse.json({ status: progress.state, progress });
  return NextResponse.json({ status: "not_indexed" });
}
