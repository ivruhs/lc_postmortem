// test-checkpoint3.ts
import { samplingQueue } from "./lib/queue";
import { redis } from "./lib/redis";

// Import the worker so it boots up in this exact terminal process
import "./worker/sampling-worker";

async function runCheckpoint3() {
  const slug = "weekly-contest-492"; // Older contest
  const testUsername = "ivruhs1809"; // Change this if you want to test your own username

  console.log(`🧹 Clearing old test data for ${slug}...`);
  await redis.del(`contest:${slug}:sampled`);
  await redis.del(`contest:${slug}:status`);

  console.log(
    `🚀 Adding sampling job to BullMQ for ${slug} (User: ${testUsername})`,
  );

  // 1. Add the job to your queue
  const job = await samplingQueue.add("sample-job", {
    contestSlug: slug,
    username: testUsername,
  });

  console.log(`⏳ Waiting for worker to process (~1-2 minutes)...\n`);

  // 2. Poll for progress updates
  while (true) {
    const status = await redis.get(`contest:${slug}:status`);
    if (status === "sampled") {
      console.log(`\n\n✅ Worker finished saving to Redis!`);
      break;
    }

    const jobState = await job.getState();
    const progress: any = await job.progress;

    // Print the custom progress object your worker is emitting
    if (progress && typeof progress === "object") {
      process.stdout.write(
        `\r🔄 [${jobState}] ${progress.pct}% : ${progress.stage}`.padEnd(80),
      );
    } else {
      process.stdout.write(`\r🔄 [${jobState}] Starting up...`.padEnd(80));
    }

    await new Promise((r) => setTimeout(r, 1000));
  }

  // 3. Verification Checks
  console.log(`\n--- Verification Checks ---`);

  const rawData = await redis.get(`contest:${slug}:sampled`);
  if (!rawData) throw new Error("Dataset not found in Redis!");

  // Handle both string and auto-parsed Upstash objects
  const data = typeof rawData === "string" ? JSON.parse(rawData) : rawData;

  console.log(`Total Participants in Full Contest: ${data.totalParticipants}`);
  console.log(`Sampled Participants Extracted: ${data.participants.length}`);

  // A. Verify isExact = false
  const isExactCorrect = data.isExact === false;
  console.log(
    `[${isExactCorrect ? "PASS" : "FAIL"}] isExact flag is false: ${data.isExact}`,
  );

  // B. Verify User is safely included in the sample
  const userFound = data.participants.find(
    (p: any) => p.username.toLowerCase() === testUsername.toLowerCase(),
  );

  console.log(
    `[${userFound ? "PASS" : "FAIL"}] Target user '${testUsername}' guaranteed in dataset.`,
  );

  if (userFound) {
    console.log(
      `   -> Verified at Rank ${userFound.rank} with Score ${userFound.score}`,
    );
  } else {
    console.log(
      `   -> WARNING: User not found. Check if ${testUsername} actually participated in ${slug}.`,
    );
  }

  process.exit(0);
}

runCheckpoint3();
