// lib/redis.ts
import { Redis } from "@upstash/redis";
import IORedis from "ioredis";
import { gzipSync, gunzipSync } from "node:zlib";

// For API routes (REST-based, works in Vercel serverless)
export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// For BullMQ workers (requires persistent connection — worker process only)
export const getIORedisConnection = () => {
  const redisUrl = process.env.REDIS_URL!;

  if (!redisUrl) {
    throw new Error("Missing REDIS_URL in environment variables.");
  }

  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
    // UPSTASH FIX: Force TLS and prevent the connection from dropping
    tls: {
      rejectUnauthorized: false,
    },
    keepAlive: 10000,
  });
};

// ── Compressed dataset helpers ──────────────────────────────────────────────
// Datasets (15-80 MB JSON) compress ~85–90% with gzip because participant
// data is highly repetitive. We store as base64-encoded gzip in Redis.

const COMPRESSED_PREFIX = "gz:";

/**
 * Store a large JSON-serializable object compressed with gzip.
 * Stored as a base64 string with "gz:" prefix for detection.
 */
export async function setCompressed<T>(
  key: string,
  data: T,
  opts?: { ex: number },
): Promise<void> {
  const json = JSON.stringify(data);
  const compressed = gzipSync(Buffer.from(json, "utf-8"), { level: 6 });
  const b64 = COMPRESSED_PREFIX + compressed.toString("base64");
  if (opts?.ex) {
    await redis.set(key, b64, { ex: opts.ex });
  } else {
    await redis.set(key, b64);
  }
}

/**
 * Read a value that may or may not be gzip-compressed.
 * Handles both compressed (prefixed with "gz:") and legacy uncompressed data.
 */
export async function getCompressed<T>(key: string): Promise<T | null> {
  const raw = await redis.get(key);
  if (!raw) return null;

  if (typeof raw === "string" && raw.startsWith(COMPRESSED_PREFIX)) {
    const b64 = raw.slice(COMPRESSED_PREFIX.length);
    const buf = Buffer.from(b64, "base64");
    const json = gunzipSync(buf).toString("utf-8");
    return JSON.parse(json) as T;
  }

  // Legacy path: uncompressed JSON stored directly
  if (typeof raw === "string") {
    return JSON.parse(raw) as T;
  }

  // Upstash sometimes auto-parses objects
  return raw as T;
}
