// GET /contest/:slug/random — redirect to a random scoring contestant's report.
import { NextRequest, NextResponse } from "next/server";
import { getDataset } from "@/lib/storage";
import { userPath } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ds = await getDataset(slug);
  if (!ds) return NextResponse.redirect(new URL("/", req.url));
  const scoring = ds.participants.filter((p) => p.score > 0);
  const pool = scoring.length ? scoring : ds.participants;
  if (pool.length === 0) return NextResponse.redirect(new URL(`/contest/${slug}`, req.url));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return NextResponse.redirect(new URL(userPath(slug, pick.username), req.url), 307);
}
