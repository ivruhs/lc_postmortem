// GET /api/user/:username/history — rated contest history with summary stats.
import { NextRequest, NextResponse } from "next/server";
import { getUserHistory } from "@/lib/history";

export type { ContestHistoryEntry, HistoryPayload } from "@/lib/history";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const payload = await getUserHistory(username);
  if (payload === "not_found") return NextResponse.json({ error: "user_not_found" }, { status: 404 });
  if (payload === null) {
    return NextResponse.json({ error: "LeetCode is unreachable right now" }, { status: 503 });
  }
  return NextResponse.json(payload);
}
