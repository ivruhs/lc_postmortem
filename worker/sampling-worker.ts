// worker/sampling-worker.ts
import { Worker } from "bullmq";
import { getIORedisConnection } from "../lib/redis";
import { redis } from "../lib/redis";
import {
  fetchContestInfo,
  fetchRankingPage,
  fetchUserContestHistory,
  fetchAllProblemTags,
} from "../lib/leetcode";
import { pacedFetch } from "../lib/pacing";
import { Participant, ContestDataset } from "../types";
import { detectScoreTiers, selectSamplePages } from "../lib/sampling";

new Worker(
  "sampling",
  async (job) => {
    const { contestSlug, username } = job.data;

    await job.updateProgress({ pct: 5, stage: "Fetching contest info..." });
    const contestInfo = await fetchContestInfo(contestSlug);
    const problemTags = await fetchAllProblemTags(contestInfo.questions);

    const firstPage = await fetchRankingPage(contestSlug, 1);
    const totalPages = Math.ceil(firstPage.totalParticipants / 25);

    const userHistory = await fetchUserContestHistory(username);
    const contestEntry = userHistory.find(
      (h: any) => h.contest.title === contestInfo.title,
    );
    const userRank = contestEntry?.ranking ?? null;
    const userPage = userRank ? Math.ceil(userRank / 25) : null;

    await job.updateProgress({
      pct: 15,
      stage: "Analyzing contest structure...",
    });
    const tiers = await detectScoreTiers(contestSlug, totalPages);

    // 200 pages instead of 50 — ~12% coverage, much better statistical validity
    const samplePages = selectSamplePages(tiers, totalPages, 200);

    // ±5 page neighborhood (was ±2) to better capture the user's immediate competition
    if (userPage) {
      const neighborhood = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]
        .map((offset) => userPage + offset)
        .filter((p) => p >= 1 && p <= totalPages);
      neighborhood.forEach((p) => {
        if (!samplePages.includes(p)) samplePages.push(p);
      });
    }
    samplePages.sort((a, b) => a - b);

    const allParticipants: Participant[] = [...firstPage.participants];
    for (let i = 0; i < samplePages.length; i++) {
      if (samplePages[i] === 1) continue;
      await job.updateProgress({
        pct: 20 + Math.round((i / samplePages.length) * 70),
        stage: `Fetching sample page ${i + 1} of ${samplePages.length}...`,
      });
      const result = await pacedFetch(() =>
        fetchRankingPage(contestSlug, samplePages[i]),
      );
      allParticipants.push(...result.participants);
    }

    const dataset: ContestDataset = {
      contestInfo,
      participants: allParticipants,
      problemTags,
      totalParticipants: firstPage.totalParticipants,
      isExact: false,
      fetchedAt: Date.now(),
      scoreTiers: tiers, // stored for tier-aware rank estimation in compute.ts
    };

    await redis.set(`contest:${contestSlug}:sampled`, JSON.stringify(dataset), {
      ex: 60 * 60 * 24 * 7,
    });
    await redis.set(`contest:${contestSlug}:status`, "sampled", {
      ex: 60 * 60 * 24 * 7,
    });
    await job.updateProgress({ pct: 100, stage: "Done" });
  },
  { connection: getIORedisConnection() },
);
