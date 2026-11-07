// GET /api/admin/contests — indexed contests + storage mode. Requires x-admin-secret.
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { isRedisConfigured, listContests } from "@/lib/storage";

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const contests = await listContests();
  return NextResponse.json({
    contests: contests.map((c) => ({ slug: c.slug, title: c.title, participants: c.totalParticipants, fetchedAt: c.fetchedAt })),
    storage: isRedisConfigured() ? "files + redis" : "files",
  });
}
