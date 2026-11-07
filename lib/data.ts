// lib/data.ts — request-scoped loaders shared by pages, metadata and images.
import { cache } from "react";
import { getDataset } from "@/lib/storage";
import { computeContestAnalysis, computeContestStats, UserNotFoundError } from "@/lib/compute";

export const loadDataset = cache((slug: string) => getDataset(slug));

export const loadStats = cache(async (slug: string) => {
  const ds = await loadDataset(slug);
  return ds ? computeContestStats(slug, ds) : null;
});

/** null → contest missing; "no_user" → contest exists but the user didn't take part. */
export const loadAnalysis = cache(async (slug: string, username: string) => {
  const ds = await loadDataset(slug);
  if (!ds) return null;
  try {
    return computeContestAnalysis(slug, ds, username);
  } catch (e) {
    if (e instanceof UserNotFoundError) return "no_user" as const;
    throw e;
  }
});
