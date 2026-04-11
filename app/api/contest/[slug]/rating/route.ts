// app/api/contest/[slug]/rating/route.ts
//
// Returns rating change data for a user in a specific contest.
// Primary source: api.entranthub.com raw JSON API
//
// Next.js 15 App Router Compatible.

import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";

export interface RatingData {
  contestTitle: string;
  rank: number | null;
  oldRating: number | null;
  newRating: number | null;
  delta: number | null;
  expectedRating: number | null;
  source: "entranthub" | "cached";
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function cacheKey(slug: string, username: string) {
  return `contest:${slug}:rating:${username.toLowerCase()}`;
}

function formatTitle(slug: string) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// ── Entranthub JSON API Fetcher ──────────────────────────────────────────────

async function fetchEntrantHubAPI(
  slug: string,
  username: string,
): Promise<RatingData | null> {
  try {
    const url = `https://api.entranthub.com/api/v1/contests/leetcode/contests/${slug}/rankings?limit=25&offset=0&userSlug=${encodeURIComponent(username)}`;

    console.log(`[EntrantHub] Fetching: ${url}`);

    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://entranthub.com/",
        Origin: "https://entranthub.com",
        "Sec-Ch-Ua":
          '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"Windows"',
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "same-site",
      },
      signal: AbortSignal.timeout(8000),
    });

    // ── Option 2: Detailed logging ─────────────────────────────────────────
    console.log(`[EntrantHub] Status: ${res.status} ${res.statusText}`);
    console.log(
      `[EntrantHub] Response headers:`,
      Object.fromEntries(res.headers.entries()),
    );

    const rawText = await res.text();
    console.log(
      `[EntrantHub] Body (first 800 chars):\n`,
      rawText.slice(0, 800),
    );

    if (!res.ok) {
      console.log(`[EntrantHub] Non-OK status ${res.status}. Aborting.`);
      return null;
    }

    // Safe JSON parse after logging raw text
    let jsonData: any;
    try {
      jsonData = JSON.parse(rawText);
    } catch (parseErr) {
      console.error(
        `[EntrantHub] JSON parse failed. Raw response was not valid JSON.`,
        parseErr,
      );
      return null;
    }

    // Gather all possible arrays from the response
    const candidates: any[] = [];

    if (Array.isArray(jsonData)) {
      candidates.push(...jsonData);
    } else if (jsonData && typeof jsonData === "object") {
      if (Array.isArray(jsonData.data)) candidates.push(...jsonData.data);
      if (Array.isArray(jsonData.rankings))
        candidates.push(...jsonData.rankings);
      if (Array.isArray(jsonData.results)) candidates.push(...jsonData.results);
      if (Array.isArray(jsonData.items)) candidates.push(...jsonData.items);
      if (jsonData.username || jsonData.userSlug || jsonData.handle)
        candidates.push(jsonData);
    }

    console.log(`[EntrantHub] Candidate entries found: ${candidates.length}`);

    // Loop through the candidates and find the matching user
    for (const entry of candidates) {
      const entryUser: string =
        entry?.userSlug ??
        entry?.username ??
        entry?.user ??
        entry?.handle ??
        "";

      if (entryUser.toLowerCase() !== username.toLowerCase()) continue;

      console.log(`[EntrantHub] Matched user entry:`, JSON.stringify(entry));

      // Extract the exact base fields
      const rank = entry?.rank ?? entry?.ranking ?? null;
      const oldRating = entry?.oldRating ?? entry?.old_rating ?? null;

      const newRating =
        entry?.newRating ??
        entry?.new_rating ??
        entry?.expectedRating ??
        entry?.predictedRating ??
        null;

      let delta = null;
      if (newRating !== null && oldRating !== null) {
        delta = newRating - oldRating;
      } else {
        delta =
          entry?.delta ?? entry?.ratingChange ?? entry?.rating_change ?? null;
      }

      return {
        contestTitle: formatTitle(slug),
        rank: rank !== null ? Number(rank) : null,
        oldRating: oldRating !== null ? Number(oldRating.toFixed(2)) : null,
        newRating: newRating !== null ? Number(newRating.toFixed(2)) : null,
        delta: delta !== null ? Number(delta.toFixed(2)) : null,
        expectedRating:
          newRating !== null ? Number(newRating.toFixed(2)) : null,
        source: "entranthub",
      };
    }

    console.log(
      `[EntrantHub] No matching user found among ${candidates.length} candidates.`,
    );
    return null;
  } catch (e) {
    console.error("[EntrantHub] Fetch threw an exception:", e);
    return null;
  }
}

// ── Route handler ────────────────────────────────────────────────────────────

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const username = req.nextUrl.searchParams.get("user")?.trim();

  if (!username) {
    return NextResponse.json(
      { error: "?user= param required" },
      { status: 400 },
    );
  }

  const key = cacheKey(slug, username);

  // ── 1. Check Redis Cache ───────────────────────────────────────────────────
  try {
    const cached = await redis.get(key);
    if (cached) {
      const data =
        typeof cached === "string"
          ? JSON.parse(cached)
          : (cached as RatingData);
      return NextResponse.json({ ...data, source: "cached" });
    }
  } catch { }

  // ── 2. Fetch directly from EntrantHub JSON API ─────────────────────────────
  const ratingData = await fetchEntrantHubAPI(slug, username);

  if (!ratingData) {
    return NextResponse.json(
      {
        contestTitle: formatTitle(slug),
        rank: null,
        oldRating: null,
        newRating: null,
        delta: null,
        expectedRating: null,
        source: "entranthub",
      },
      { status: 200 },
    );
  }

  // ── 3. Cache for 12 hours ──────────────────────────────────────────────────
  try {
    await redis.set(key, JSON.stringify(ratingData), { ex: 60 * 60 * 12 });
  } catch { }

  return NextResponse.json(ratingData);
}