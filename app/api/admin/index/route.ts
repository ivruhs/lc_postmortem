// POST /api/admin/index { slug } — index a contest in the background.
//
// Indexing takes ~5 minutes, so this only works on a long-running server
// (`next start` / `next dev`). On serverless hosts, run `npm run index` locally
// and commit the snapshot instead — that's the free, zero-infrastructure path.
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import {
  getContestSummary,
  getIndexProgress,
  isRedisConfigured,
  isValidSlug,
  saveDataset,
  setIndexProgress,
} from "@/lib/storage";

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { slug: raw } = (await req.json().catch(() => ({}))) as { slug?: string };
  const slug = raw?.trim().toLowerCase() ?? "";
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "Use a slug like weekly-contest-526" }, { status: 400 });
  }
  if (await getContestSummary(slug)) {
    return NextResponse.json({ ok: true, message: `${slug} is already indexed.` });
  }
  if (process.env.VERCEL && !isRedisConfigured()) {
    return NextResponse.json(
      { error: `Serverless deployments can't index in the background. Run \`npm run index -- ${slug}\` locally and commit data/contests/.` },
      { status: 409 },
    );
  }
  const current = await getIndexProgress(slug);
  if (current?.state === "indexing" && Date.now() - current.updatedAt < 120_000) {
    return NextResponse.json({ ok: true, message: "Already indexing." });
  }

  await setIndexProgress(slug, { state: "indexing", page: 0, total: 0, pct: 0, updatedAt: Date.now() });

  void (async () => {
    try {
      const { indexContest } = await import("@/worker/indexer");
      let last = 0;
      const ds = await indexContest(slug, {
        onProgress: ({ done, total }) => {
          if (Date.now() - last < 2000 && done !== total) return;
          last = Date.now();
          void setIndexProgress(slug, {
            state: "indexing",
            page: done,
            total,
            pct: Math.round((done / total) * 100),
            updatedAt: Date.now(),
          });
        },
      });
      await saveDataset(slug, ds, process.env.VERCEL ? "redis" : "file");
      await setIndexProgress(slug, null);
    } catch (err) {
      console.error(`[admin/index] ${slug} failed:`, err);
      await setIndexProgress(slug, {
        state: "failed",
        page: 0,
        total: 0,
        pct: 0,
        error: (err as Error).message,
        updatedAt: Date.now(),
      });
    }
  })();

  return NextResponse.json({ ok: true, message: `Indexing ${slug}. This takes about 5 minutes.` });
}
