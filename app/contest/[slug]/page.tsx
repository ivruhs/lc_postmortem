// app/contest/[slug]/page.tsx
import { redis } from "@/lib/redis";
import { computeContestAnalysis, ContestAnalysis } from "@/lib/compute";
import { ContestDataset } from "@/types";
import { redirect } from "next/navigation";
import ResultsPageClient from "./ResultsPageClient";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ContestResultsPage({
  params,
  searchParams,
}: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const username =
    typeof sp.username === "string" ? sp.username : sp.username?.[0] ?? "";

  if (!username) {
    redirect(`/?error=user_not_found&slug=${encodeURIComponent(slug)}&username=`);
  }

  // Try exact first, then sampled
  let datasetRaw: string | null = null;
  let dataset: ContestDataset | null = null;

  try {
    const exactRaw = await redis.get(`contest:${slug}:full`);
    const sampledRaw = await redis.get(`contest:${slug}:sampled`);

    datasetRaw = (exactRaw || sampledRaw) as string | null;

    if (!datasetRaw) {
      redirect(`/?error=not_found&slug=${encodeURIComponent(slug)}`);
    }

    dataset =
      typeof datasetRaw === "string"
        ? JSON.parse(datasetRaw)
        : (datasetRaw as unknown as ContestDataset);
  } catch (err: any) {
    if (err?.digest?.startsWith("NEXT_REDIRECT")) throw err;
    console.error("Failed to load dataset:", err);
    redirect(`/?error=fetch_failed&slug=${encodeURIComponent(slug)}`);
  }

  if (!dataset) {
    redirect(`/?error=not_found&slug=${encodeURIComponent(slug)}`);
  }

  // Find user in dataset
  const me = dataset.participants.find(
    (p) => p.username.toLowerCase() === username.toLowerCase()
  );

  if (!me) {
    redirect(
      `/?error=user_not_found&slug=${encodeURIComponent(slug)}&username=${encodeURIComponent(username)}`
    );
  }

  // Compute analysis
  let analysis: ContestAnalysis;
  try {
    analysis = computeContestAnalysis(dataset, username);
  } catch (err: any) {
    console.error("Analysis computation failed:", err);
    redirect(
      `/?error=fetch_failed&slug=${encodeURIComponent(slug)}`
    );
  }

  // Cache the result
  try {
    await redis.set(
      `contest:${slug}:result:${username.toLowerCase()}`,
      JSON.stringify(analysis),
      { ex: 60 * 60 * 24 * 7 }
    );
  } catch (err) {
    console.error("Failed to cache analysis result:", err);
    // Non-fatal — continue
  }

  return <ResultsPageClient analysis={analysis} slug={slug} username={username} />;
}
