// POST /api/contest/analyze { contestSlug, username } — full analysis as JSON.
import { NextRequest, NextResponse } from "next/server";
import { getDataset, isValidSlug } from "@/lib/storage";
import { computeContestAnalysis, UserNotFoundError } from "@/lib/compute";

export async function POST(req: NextRequest) {
  let body: { contestSlug?: string; username?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const slug = body.contestSlug?.trim().toLowerCase() ?? "";
  const username = body.username?.trim() ?? "";
  if (!isValidSlug(slug) || !username) {
    return NextResponse.json(
      { error: "contestSlug (e.g. weekly-contest-526) and username are required" },
      { status: 400 },
    );
  }
  const ds = await getDataset(slug);
  if (!ds) return NextResponse.json({ error: "contest_not_indexed" }, { status: 404 });
  try {
    return NextResponse.json({ status: "ready", data: computeContestAnalysis(slug, ds, username) });
  } catch (e) {
    if (e instanceof UserNotFoundError) {
      return NextResponse.json({ error: "user_not_in_contest" }, { status: 404 });
    }
    console.error("[analyze]", e);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
