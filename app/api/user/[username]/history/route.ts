// app/api/user/[username]/history/route.ts
//
// Feature 4.9: Historical Contest Dashboard
// Thin wrapper — all logic lives in lib/historyUtils.ts

import { NextRequest, NextResponse } from "next/server";
import { getUserHistory } from "@/lib/historyUtils";

// Re-export types so existing imports like:
//   import { HistoryPayload } from "@/app/api/user/[username]/history/route"
// continue to work without changes anywhere else in the codebase.
export type { ContestHistoryEntry, HistoryPayload } from "@/lib/historyUtils";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;

  const payload = await getUserHistory(username);

  if (payload === null) {
    return NextResponse.json(
      { error: "LeetCode API error: could not fetch contest history" },
      { status: 503 },
    );
  }

  return NextResponse.json(payload);
}
