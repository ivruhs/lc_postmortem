// lib/storage/index.ts
//
// Storage facade. Two backends, both free:
//
//   1. Files (always on): gzipped snapshots under data/contests/ that ship with
//      the repo. Zero services, zero cost, survives any provider shutting down
//      an idle database. This is what the public demo runs on.
//   2. Upstash Redis (optional): enabled when UPSTASH_REDIS_REST_URL/TOKEN are
//      set. Adds on-demand indexing from the admin panel on a long-running
//      server, plus shared caches across serverless instances.
//
// Every Redis call is wrapped so an unreachable database degrades to "miss"
// instead of taking pages down.

import { promises as fs } from "node:fs";
import path from "node:path";
import { getHeapStatistics } from "node:v8";
import type { Redis } from "@upstash/redis";
import { ContestDataset, ContestSummary } from "@/types";
import { deserializeDataset, serializeDataset, summarize } from "./codec";

const DATA_DIR = path.join(process.cwd(), "data", "contests");
const MANIFEST = path.join(DATA_DIR, "manifest.json");
const datasetPath = (slug: string) => path.join(DATA_DIR, `${slug}.json.gz`);

export const SLUG_RE = /^(weekly|biweekly)-contest-\d+$/;
export const isValidSlug = (s: string) => SLUG_RE.test(s);

// ── Redis (optional, with a circuit breaker) ─────────────────────────────────

let redisClient: Redis | null | undefined;
let redisDownUntil = 0;

async function getRedis(): Promise<Redis | null> {
  if (Date.now() < redisDownUntil) return null;
  if (redisClient !== undefined) return redisClient;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    redisClient = null;
    return null;
  }
  const { Redis } = await import("@upstash/redis");
  redisClient = new Redis({ url, token, retry: { retries: 0 } });
  return redisClient;
}

export function isRedisConfigured() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

async function withRedis<T>(
  fn: (r: Redis) => Promise<T>,
  fallback: T,
): Promise<T> {
  const r = await getRedis();
  if (!r) return fallback;
  try {
    return await fn(r);
  } catch (err) {
    // Trip the breaker for a minute so a dead database doesn't add latency
    // to every request.
    redisDownUntil = Date.now() + 60_000;
    console.warn(
      `[storage] Redis unavailable, using file/memory only for 60s: ${(err as Error).message}`,
    );
    return fallback;
  }
}

// ── File manifest ─────────────────────────────────────────────────────────────

async function readManifest(): Promise<ContestSummary[]> {
  try {
    return JSON.parse(await fs.readFile(MANIFEST, "utf-8"));
  } catch {
    return [];
  }
}

// ── Contest listing ───────────────────────────────────────────────────────────

export async function listContests(): Promise<ContestSummary[]> {
  const fromFiles = await readManifest();
  const fromRedis = await withRedis(async (r) => {
    const slugs = (await r.smembers("contests:index")) ?? [];
    if (slugs.length === 0) return [] as ContestSummary[];
    const raw = await r.mget<(ContestSummary | string | null)[]>(
      ...slugs.map((s) => `contest:${s}:summary`),
    );
    return raw
      .map((v) => (typeof v === "string" ? JSON.parse(v) : v))
      .filter(Boolean) as ContestSummary[];
  }, [] as ContestSummary[]);

  const bySlug = new Map<string, ContestSummary>();
  for (const c of [...fromRedis, ...fromFiles]) bySlug.set(c.slug, c);
  return [...bySlug.values()].sort((a, b) => b.startTime - a.startTime);
}

export async function getContestSummary(
  slug: string,
): Promise<ContestSummary | null> {
  return (await listContests()).find((c) => c.slug === slug) ?? null;
}

// ── Datasets (with a tiny in-process LRU) ─────────────────────────────────────

// A decoded contest plus its analysis indexes takes ~18 MB of heap (more while
// it is being built). Reloading one costs ~130 ms of CPU (gunzip + decode +
// indexes), so keep as many as the heap allows, up to a dozen. Sized from the
// real heap limit: a 1 GB+ serverless function keeps 12, but a 512 MB server
// (Node caps the heap near 256 MB there) keeps 3. A fixed 12 ran such a server
// out of memory. CONTEST_CACHE_SIZE overrides the estimate.
const HEAP_MB = getHeapStatistics().heap_size_limit / 1024 / 1024;
const LRU_SIZE =
  Number(process.env.CONTEST_CACHE_SIZE) ||
  Math.max(1, Math.min(12, Math.floor((HEAP_MB - 150) / 30)));
const lru = new Map<string, Promise<ContestDataset | null>>();

export function getDataset(slug: string): Promise<ContestDataset | null> {
  if (!isValidSlug(slug)) return Promise.resolve(null);
  const hit = lru.get(slug);
  if (hit) {
    lru.delete(slug);
    lru.set(slug, hit);
    return hit;
  }
  const p = loadDataset(slug).then((ds) => {
    if (!ds) lru.delete(slug); // don't cache misses
    return ds;
  });
  lru.set(slug, p);
  while (lru.size > LRU_SIZE) lru.delete(lru.keys().next().value!);
  return p;
}

async function loadDataset(slug: string): Promise<ContestDataset | null> {
  try {
    return deserializeDataset(await fs.readFile(datasetPath(slug)));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
  return withRedis(async (r) => {
    const raw = await r.get<string>(`contest:${slug}:full`);
    if (typeof raw !== "string" || !raw.startsWith("gz:")) return null;
    return deserializeDataset(Buffer.from(raw.slice(3), "base64"));
  }, null);
}

export async function saveDataset(
  slug: string,
  ds: ContestDataset,
  target: "file" | "redis",
): Promise<{ bytes: number }> {
  const buf = serializeDataset(ds);
  const summary = summarize(slug, ds);
  if (target === "file") {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(datasetPath(slug), buf);
    const manifest = (await readManifest()).filter((c) => c.slug !== slug);
    manifest.push(summary);
    manifest.sort((a, b) => b.startTime - a.startTime);
    await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  } else {
    const r = await getRedis();
    if (!r) throw new Error("Redis is not configured");
    await r.set(`contest:${slug}:full`, "gz:" + buf.toString("base64"));
    await r.set(`contest:${slug}:summary`, JSON.stringify(summary));
    await r.sadd("contests:index", slug);
  }
  lru.delete(slug);
  return { bytes: buf.length };
}

// ── Indexing status (Redis when available, else process memory) ─────────────

export interface IndexProgress {
  state: "indexing" | "failed";
  page: number;
  total: number;
  pct: number;
  error?: string;
  updatedAt: number;
}

const memStatus = new Map<string, IndexProgress>();

export async function getIndexProgress(
  slug: string,
): Promise<IndexProgress | null> {
  const fromRedis = await withRedis(
    (r) => r.get<IndexProgress>(`contest:${slug}:progress`),
    null,
  );
  return fromRedis ?? memStatus.get(slug) ?? null;
}

export async function setIndexProgress(
  slug: string,
  p: IndexProgress | null,
): Promise<void> {
  if (p) memStatus.set(slug, p);
  else memStatus.delete(slug);
  await withRedis(async (r) => {
    if (p) await r.set(`contest:${slug}:progress`, p, { ex: 60 * 60 * 6 });
    else await r.del(`contest:${slug}:progress`);
  }, undefined);
}

// ── Small TTL cache (Redis when available, else bounded process memory) ──────

const memCache = new Map<string, { value: unknown; expires: number }>();
const MEM_CACHE_MAX = 500;

export async function cacheGet<T>(key: string): Promise<T | null> {
  const local = memCache.get(key);
  if (local && local.expires > Date.now()) return local.value as T;
  if (local) memCache.delete(key);
  return withRedis(async (r) => {
    const v = await r.get<T | string>(key);
    if (v === null || v === undefined) return null;
    return (typeof v === "string" ? JSON.parse(v) : v) as T;
  }, null);
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  memCache.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
  while (memCache.size > MEM_CACHE_MAX) {
    memCache.delete(memCache.keys().next().value!);
  }
  await withRedis(
    (r) => r.set(key, JSON.stringify(value), { ex: ttlSeconds }),
    undefined,
  );
}
