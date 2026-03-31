// lib/redis.ts
import { Redis } from "@upstash/redis";
import IORedis from "ioredis";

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
