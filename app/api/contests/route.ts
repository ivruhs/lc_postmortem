// GET /api/contests — every indexed contest with headline stats.
import { NextResponse } from "next/server";
import { listContests } from "@/lib/storage";

export async function GET() {
  const contests = await listContests();
  return NextResponse.json({ contests });
}
