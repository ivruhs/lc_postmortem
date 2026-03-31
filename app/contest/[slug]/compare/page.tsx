// app/contest/[slug]/compare/page.tsx
// Feature 4.7 — Friend / Peer Comparison
// Server component: loads both users from Redis dataset, computes side-by-side analysis.

import { notFound, redirect } from "next/navigation";
import { redis } from "@/lib/redis";
import { computeContestAnalysis } from "@/lib/compute";
import { ContestDataset } from "@/types";
import { RatingData } from "@/app/api/contest/[slug]/rating/route";
import ComparePageClient from "./ComparePageClient";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ user1?: string; user2?: string }>;
}

export default async function ComparePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;

  const user1 = sp.user1?.trim();
  const user2 = sp.user2?.trim();

  if (!user1 || !user2) redirect(`/contest/${slug}`);
  if (user1.toLowerCase() === user2.toLowerCase()) {
    redirect(`/contest/${slug}?username=${encodeURIComponent(user1)}`);
  }

  // ── 1. Load dataset ───────────────────────────────────────────────────────
  const status = await redis.get(`contest:${slug}:status`);
  if (!status || status === "indexing") redirect(`/?slug=${slug}`);

  const dataKey = status === "ready" ? "full" : "sampled";
  const datasetRaw = await redis.get(`contest:${slug}:${dataKey}`);

  if (!datasetRaw) notFound();

  const dataset: ContestDataset =
    typeof datasetRaw === "string"
      ? JSON.parse(datasetRaw)
      : (datasetRaw as ContestDataset);

  // ── 2. Compute analysis for both users ────────────────────────────────────
  let analysis1: ReturnType<typeof computeContestAnalysis> | null = null;
  let analysis2: ReturnType<typeof computeContestAnalysis> | null = null;

  try {
    analysis1 = computeContestAnalysis(dataset, user1);
  } catch { }
  try {
    analysis2 = computeContestAnalysis(dataset, user2);
  } catch { }

  // ── 3. Fetch rating data for both (parallel, best-effort) ─────────────────
  async function fetchRating(username: string): Promise<RatingData | null> {
    try {
      const key = `contest:${slug}:rating:${username.toLowerCase()}`;
      const cached = await redis.get(key);
      if (cached) {
        return typeof cached === "string"
          ? JSON.parse(cached)
          : (cached as RatingData);
      }
      // Not cached — skip server-side fetch to avoid long waterfall.
      // The ComparePageClient will fetch it client-side.
      return null;
    } catch {
      return null;
    }
  }

  const [rating1, rating2] = await Promise.all([
    fetchRating(user1),
    fetchRating(user2),
  ]);

  return (
    <ComparePageClient
      slug={slug}
      user1={user1}
      user2={user2}
      analysis1={analysis1}
      analysis2={analysis2}
      rating1={rating1}
      rating2={rating2}
      isExact={dataset.isExact}
      totalParticipants={dataset.totalParticipants}
      contestInfo={dataset.contestInfo}
    />
  );
}
