// worker/cron-indexer.ts
const BATCH_SIZE = 50;
const BATCH_PAUSE_MS = 30_000; // 30 seconds between batches
const REQUEST_DELAY_MS = 500; // base delay between pages
const RATE_LIMIT_PAUSE = 300_000; // 5 minutes on 429

import { redis, setCompressed } from "../lib/redis";
import { pacedFetch, sleep } from "../lib/pacing";
import { ContestDataset, Participant } from "../types/index";
import {
  fetchContestInfo,
  fetchAllProblemTags,
  fetchRankingPage,
} from "../lib/leetcode";

export async function indexContest(contestSlug: string) {
  const tempKey = `contest:${contestSlug}:tempParticipants`;
  const progressKey = `contest:${contestSlug}:indexProgress`;

  try {
    const contestInfo = await fetchContestInfo(contestSlug);
    const problemTags = await fetchAllProblemTags(contestInfo.questions);

    // 2. Check checkpoint & load temp participants if resuming
    const saved = await redis.get(progressKey);
    // If Upstash automatically parsed it into an object, use it directly. Otherwise, parse it.
    const progressObj = saved
      ? ((typeof saved === "string" ? JSON.parse(saved) : saved) as any)
      : null;
    let startPage = progressObj ? progressObj.page + 1 : 1;

    let allParticipants: Participant[] = [];
    let total = 0; // Will be set from the first page

    if (startPage > 1) {
      console.log(
        `Resuming from page ${startPage}. Loading existing participants...`,
      );
      const savedTemp = await redis.get(tempKey);
      if (savedTemp) {
        allParticipants =
          typeof savedTemp === "string" ? JSON.parse(savedTemp) : savedTemp;
      }
      // We must fetch page 1 just to get the totalParticipants count to know when to stop
      const firstPageCheck = (await fetchRankingPage(contestSlug, 1))!;
      total = firstPageCheck.totalParticipants;
    } else {
      // Starting fresh
      const firstPage = (await fetchRankingPage(contestSlug, 1))!;
      allParticipants = firstPage.participants;
      total = firstPage.totalParticipants;
    }

    const totalPages = Math.ceil(total / 25);
    console.log(`Target users: ${total} | Target pages: ${totalPages}`);

    let consecutive429 = 0;
    for (let page = Math.max(startPage, 2); page <= totalPages; page++) {
      try {
        const result = (await pacedFetch(
          () => fetchRankingPage(contestSlug, page),
          REQUEST_DELAY_MS,
        ))!;
        allParticipants.push(...result.participants);
        consecutive429 = 0;

        await redis.set(
          progressKey,
          JSON.stringify({
            page,
            total: totalPages,
            pct: Math.round((page / totalPages) * 100),
          }),
          { ex: 3600 * 24 },
        );

        // Save the accumulated array at batch boundaries
        if (page % BATCH_SIZE === 0 && page < totalPages) {
          console.log(
            `Batch complete (Page ${page}/${totalPages}). Caching array & sleeping 30s...`,
          );
          await redis.set(tempKey, JSON.stringify(allParticipants), {
            ex: 3600 * 12, // Shortened: 12 hours (was 24h)
          });
          await sleep(BATCH_PAUSE_MS);
        }
      } catch (err: any) {
        if (err.message?.includes("429") || err.message?.includes("403")) {
          consecutive429++;
          console.warn(
            `Rate limit / Block hit! Pausing for 5 mins (Strike ${consecutive429})`,
          );
          await sleep(RATE_LIMIT_PAUSE);
          page--; // retry this page
          continue;
        }
        throw err; // Real crashes get thrown
      }
    }

    // 5. Store final dataset compressed and clean up temp keys
    const dataset: ContestDataset = {
      contestInfo,
      participants: allParticipants,
      problemTags,
      totalParticipants: total,
      isExact: true,
      fetchedAt: Date.now(),
    };

    console.log("Compressing and saving final dataset...");
    await setCompressed(`contest:${contestSlug}:full`, dataset, {
      ex: 60 * 60 * 24 * 90, // 90 days (3 months)
    });
    await redis.set(`contest:${contestSlug}:status`, "ready", {
      ex: 60 * 60 * 24 * 90, // 90 days (3 months)
    });

    // Cleanup temp keys immediately
    await redis.del(progressKey);
    await redis.del(tempKey);

    // 6. Update recently indexed list
    await redis.lpush("recent:contests", contestSlug);
    await redis.ltrim("recent:contests", 0, 4); // keep last 5
    console.log(`Indexing complete for ${contestSlug}`);
  } catch (err) {
    // Ensure temp keys get cleaned up even on failure
    console.error(`Indexing failed for ${contestSlug}, cleaning up temp keys:`, err);
    try {
      await redis.del(progressKey);
      await redis.del(tempKey);
    } catch (cleanupErr) {
      console.error("Cleanup also failed:", cleanupErr);
    }
    throw err;
  }
}
