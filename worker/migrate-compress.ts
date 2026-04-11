// worker/migrate-compress.ts
// One-time migration: reads all existing uncompressed contest datasets
// from Redis, compresses them with gzip, and replaces the originals.
// Run with: npm run migrate:compress

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Load .env.local BEFORE any module that reads process.env
const envPath = resolve(__dirname, "../.env.local");
const envContent = readFileSync(envPath, "utf-8");
for (const line of envContent.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eqIdx = trimmed.indexOf("=");
  if (eqIdx === -1) continue;
  const key = trimmed.slice(0, eqIdx);
  const value = trimmed.slice(eqIdx + 1);
  process.env[key] = value;
}

// Now import Redis (it reads env at construction time)
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const COMPRESSED_PREFIX = "gz:";

async function migrate() {
  console.log("🔍 Scanning for contest keys...\n");

  const statusKeys = (await redis.keys("contest:*:status")) ?? [];
  const slugs = statusKeys.map((k) => k.split(":")[1]);

  if (slugs.length === 0) {
    console.log("No contest data found in Redis.");
    return;
  }

  console.log(`Found ${slugs.length} contest(s): ${slugs.join(", ")}\n`);

  let compressed = 0;
  let skipped = 0;
  let totalSaved = 0;

  for (const slug of slugs) {
    for (const type of ["full", "sampled"] as const) {
      const key = `contest:${slug}:${type}`;
      const raw = await redis.get(key);

      if (!raw) continue;

      // Check if already compressed
      if (typeof raw === "string" && raw.startsWith(COMPRESSED_PREFIX)) {
        // Refresh the TTL to the new value
        const ttl = type === "full" ? 60 * 60 * 24 * 90 : 60 * 60 * 24 * 7;
        await redis.expire(key, ttl);
        console.log(`  ✅ ${key} — already compressed, refreshed TTL to ${type === "full" ? "90d" : "7d"}`);
        skipped++;
        continue;
      }

      // Read the data (handles both string JSON and auto-parsed objects)
      const jsonStr = typeof raw === "string" ? raw : JSON.stringify(raw);
      const beforeSize = jsonStr.length;

      // Compress and re-store
      const buf = gzipSync(Buffer.from(jsonStr, "utf-8"), { level: 6 });
      const b64 = COMPRESSED_PREFIX + buf.toString("base64");

      // Set with a TTL (14 days for full, 7 for sampled)
      const ttl = type === "full" ? 60 * 60 * 24 * 90 : 60 * 60 * 24 * 7;
      await redis.set(key, b64, { ex: ttl });

      const afterSize = b64.length;
      const savings = beforeSize - afterSize;
      const pctSaved = ((savings / beforeSize) * 100).toFixed(1);

      console.log(
        `  🗜️  ${key}: ${(beforeSize / 1024 / 1024).toFixed(1)}MB → ${(afterSize / 1024 / 1024).toFixed(1)}MB (${pctSaved}% saved)`,
      );

      totalSaved += savings;
      compressed++;
    }
  }

  // Clean up dead result caches
  const resultKeys = (await redis.keys("contest:*:result:*")) ?? [];
  if (resultKeys.length > 0) {
    console.log(`\n🧹 Cleaning up ${resultKeys.length} dead result cache(s)...`);
    for (const key of resultKeys) {
      await redis.del(key);
      console.log(`  🗑️  Deleted ${key}`);
    }
  }

  // Clean up per-user analysis caches
  const analysisKeys = (await redis.keys("contest:*:analysis:*")) ?? [];
  if (analysisKeys.length > 0) {
    console.log(`\n🧹 Cleaning up ${analysisKeys.length} per-user analysis cache(s)...`);
    for (const key of analysisKeys) {
      await redis.del(key);
      console.log(`  🗑️  Deleted ${key}`);
    }
  }

  console.log(`\n═══════════════════════════════════════════`);
  console.log(`  Compressed: ${compressed} dataset(s)`);
  console.log(`  Skipped:    ${skipped} (already compressed)`);
  console.log(`  Saved:      ~${(totalSaved / 1024 / 1024).toFixed(1)}MB total`);
  console.log(`  Cleaned:    ${resultKeys.length + analysisKeys.length} dead cache(s)`);
  console.log(`═══════════════════════════════════════════\n`);
}

migrate()
  .then(() => {
    console.log("✅ Migration complete.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  });
