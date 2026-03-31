// test-checkpoint1.ts
import { fetchRankingPage } from "./lib/leetcode";

async function runCheckpoint() {
  console.log("🚀 Running Checkpoint 1: Fetching Ranking Page...\n");

  try {
    const slug = "weekly-contest-493";
    const page = 1;

    const data = await fetchRankingPage(slug, page);

    console.log(`✅ Successfully fetched page ${page} of ${slug}`);
    console.log(`Total Participants: ${data.totalParticipants}`);
    console.log(`Participants on this page: ${data.participants.length}\n`);

    if (data.participants.length > 0) {
      const firstUser = data.participants[0];

      console.log("--- First Participant Dump ---");
      console.dir(firstUser, { depth: null, colors: true });

      console.log("\n--- Verification Checks ---");

      // 1. Verify 25 participants
      const has25 = data.participants.length === 25;
      console.log(
        `[${has25 ? "PASS" : "WARN"}] Expected 25 participants, got ${data.participants.length}`,
      );

      if (firstUser.submissions.length > 0) {
        const firstSub = firstUser.submissions[0];

        // 2. Verify submission keys are questionIds (numeric strings)
        // Note: In your leetcode.ts mapping, you assigned the ID to the 'problemSlug' key
        const isNumericString =
          typeof firstSub.problemSlug === "string" &&
          !isNaN(Number(firstSub.problemSlug));
        console.log(
          `[${isNumericString ? "PASS" : "FAIL"}] Submission key is a numeric string: "${firstSub.problemSlug}"`,
        );

        // 3. Verify submission status is the number 10
        const isStatusNumber =
          typeof firstSub.status === "number" && firstSub.status === 10;
        console.log(
          `[${isStatusNumber ? "PASS" : "FAIL"}] Submission status is the number 10: ${firstSub.status} (type: ${typeof firstSub.status})`,
        );
      } else {
        console.log("⚠️ First user has no submissions to verify.");
      }
    }
  } catch (error) {
    console.error("\n❌ Checkpoint 1 Failed:", error);
  }
}

runCheckpoint();
