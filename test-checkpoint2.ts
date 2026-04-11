import { indexContest } from "./worker/cron-indexer";
import { redis } from "./lib/redis";
import { ContestDataset } from "./types";
import pako from "pako";

// ✅ Safe parser (handles gzip + JSON)
function safeRedisParse(raw: string) {
  if (!raw) return null;

  try {
    if (raw.startsWith("gz:")) {
      const base64 = raw.slice(3);

      // Convert base64 → Buffer
      const binary = Buffer.from(base64, "base64");

      // Decompress gzip → string
      const decompressed = pako.ungzip(binary, { to: "string" });

      return JSON.parse(decompressed);
    }

    return JSON.parse(raw);
  } catch (err) {
    console.error("❌ Failed to parse Redis data:", err);
    throw err;
  }
}

async function runCheckpoint2() {
  const slug = "weekly-contest-492";

  console.log(
    `🚀 Starting full index for ${slug}. Grab a coffee, this takes ~35 mins...`,
  );

  try {
    console.log("🧹 Wiping previous checkpoint data...");

    await redis.del(`contest:${slug}:indexProgress`);
    await redis.del(`contest:${slug}:tempParticipants`);

    // 🚀 Run indexer
    await indexContest(slug);

    // 🔍 Fetch final dataset
    console.log("\n🔍 Indexing finished. Verifying Redis cache...");

    const rawData = (await redis.get(`contest:${slug}:full`)) as string | null;

    if (!rawData) {
      throw new Error("❌ FAIL: contest data not found in Redis.");
    }

    // Debug preview
    console.log("📦 Raw data preview:", rawData.slice(0, 50));

    // ✅ Parse safely
    const data = safeRedisParse(rawData) as ContestDataset;

    // ✅ Verification logs
    console.log(
      `\n✅ Successfully loaded dataset. Total Participants: ${data.totalParticipants}`,
    );

    console.log(
      `✅ Stored Participants Array Length: ${data.participants.length}`,
    );

    // Sample check
    const sampleUser = data.participants.find((p) => p.submissions.length > 0);

    if (sampleUser) {
      const sub = sampleUser.submissions[0];

      const isStatusNumber =
        typeof sub.status === "number" && sub.status === 10;

      console.log(
        `[${isStatusNumber ? "PASS" : "FAIL"}] Submission status is 10: ${sub.status}`,
      );

      const isStringId =
        typeof sub.problemSlug === "string" && !isNaN(Number(sub.problemSlug));

      console.log(
        `[${isStringId ? "PASS" : "FAIL"}] problemSlug is numeric string: "${sub.problemSlug}"`,
      );
    } else {
      console.log("⚠️ WARN: No user with submissions found.");
    }

    // ✅ Check recent contests list
    const recent = await redis.lrange("recent:contests", 0, -1);

    console.log(
      `[${recent.includes(slug) ? "PASS" : "FAIL"}] Exists in recent contests`,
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
