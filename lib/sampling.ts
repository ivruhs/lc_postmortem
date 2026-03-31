// lib/sampling.ts

import { fetchRankingPage } from "./leetcode";
import { sleep } from "./pacing";
import { ScoreTier } from "../types";

export async function detectScoreTiers(
  contestSlug: string,
  totalPages: number,
): Promise<ScoreTier[]> {
  const fractions = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
  const probePages = fractions.map((f) =>
    Math.max(1, Math.round(f * totalPages)),
  );

  const probeResults = await Promise.all(
    probePages.map(async (page, i) => {
      await sleep(i * 600);
      const r = await fetchRankingPage(contestSlug, page);
      return { page, score: r.participants[0]?.score ?? 0 };
    }),
  );

  const tiers: ScoreTier[] = [];
  let tierStart = 1;

  for (let i = 1; i < probeResults.length; i++) {
    if (probeResults[i].score !== probeResults[i - 1].score) {
      const endPage = probeResults[i].page - 1;
      tiers.push({
        score: probeResults[i - 1].score,
        startPage: tierStart,
        endPage,
        totalUsers: (endPage - tierStart + 1) * 25,
      });
      tierStart = probeResults[i].page;
    }
  }

  tiers.push({
    score: probeResults[probeResults.length - 1].score,
    startPage: tierStart,
    endPage: totalPages,
    totalUsers: (totalPages - tierStart + 1) * 25,
  });

  return tiers;
}

export function selectSamplePages(
  tiers: Array<{ startPage: number; endPage: number }>,
  totalPages: number,
  totalSamplePages = 200,
): number[] {
  const pages: number[] = [];

  for (const tier of tiers) {
    const tierSize = tier.endPage - tier.startPage + 1;
    const tierFraction = tierSize / totalPages;
    const pagesInTier = Math.max(
      1,
      Math.round(tierFraction * totalSamplePages),
    );
    const step = Math.floor(tierSize / pagesInTier);

    for (let i = 0; i < pagesInTier; i++) {
      const page = Math.min(tier.startPage + i * step, tier.endPage);
      if (!pages.includes(page)) pages.push(page);
    }
  }

  return pages.sort((a, b) => a - b);
}
