// test-checkpoint2.ts
import { indexContest } from "./worker/cron-indexer";
import { redis } from "./lib/redis";
import { ContestDataset } from "./types";

async function runCheckpoint2() {
  const slug = "weekly-contest-496";
  console.log(
    `🚀 Starting full index for ${slug}. Grab a coffee, this takes ~35 mins...`,
  );

  try {
    console.log("🧹 Wiping previous checkpoint data...");
    await redis.del(`contest:${slug}:indexProgress`);
    await redis.del(`contest:${slug}:tempParticipants`);

    // 1. Run the indexer
    await indexContest(slug);

    // 2. Fetch the final payload from Redis
    console.log("\n🔍 Indexing finished. Verifying Redis cache...");
    const rawData = await redis.get(`contest:${slug}:full`);

    if (!rawData) {
      throw new Error("❌ FAIL: contest data not found in Redis.");
    }

    const data = (
      typeof rawData === "string" ? JSON.parse(rawData) : rawData
    ) as ContestDataset;

    // 3. Verification Checks
    console.log(
      `\n✅ Successfully loaded dataset. Total Participants: ${data.totalParticipants}`,
    );
    console.log(
      `✅ Stored Participants Array Length: ${data.participants.length}`,
    );

    const sampleUser = data.participants.find((p) => p.submissions.length > 0);

    if (sampleUser) {
      const sub = sampleUser.submissions[0];

      const isStatusNumber =
        typeof sub.status === "number" && sub.status === 10;
      console.log(
        `[${isStatusNumber ? "PASS" : "FAIL"}] Submission status is a number (10): ${sub.status}`,
      );

      const isStringId =
        typeof sub.problemSlug === "string" && !isNaN(Number(sub.problemSlug));
      console.log(
        `[${isStringId ? "PASS" : "FAIL"}] Submission problemSlug is a numeric string: "${sub.problemSlug}"`,
      );
    } else {
      console.log("⚠️ WARN: Could not find a user with submissions to verify.");
    }

    // 4. Verify Recent Contests List
    const recent = await redis.lrange("recent:contests", 0, -1);
    console.log(
      `[${recent.includes(slug) ? "PASS" : "FAIL"}] Slug exists in 'recent:contests' list:`,
      recent,
    );
  } catch (err) {
    console.error("\n❌ Fatal Error during Checkpoint 2:", err);
  } finally {
    process.exit(0);
  }
}

runCheckpoint2();

// npx tsx --env-file=.env.local test-checkpoint2.ts
