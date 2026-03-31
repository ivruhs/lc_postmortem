// lib/queue.ts
import { Queue } from "bullmq";
import { getIORedisConnection } from "./redis";

export const samplingQueue = new Queue("sampling", {
  connection: getIORedisConnection(),
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 10_000 },
    removeOnComplete: { age: 3600 },
    removeOnFail: { age: 3600 },
  },
});
