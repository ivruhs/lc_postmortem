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
  expectedRating: number | null; // Kept for frontend interface compatibility, but unused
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

    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Referer: "https://entranthub.com/",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.log(`EntrantHub API returned ${res.status}`);
      return null;
    }

    const jsonData = await res.json();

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

    // Loop through the candidates and find the matching user
    for (const entry of candidates) {
      const entryUser: string =
        entry?.userSlug ??
        entry?.username ??
        entry?.user ??
        entry?.handle ??
        "";

      if (entryUser.toLowerCase() !== username.toLowerCase()) continue;

      // Extract the exact base fields
      const rank = entry?.rank ?? entry?.ranking ?? null;
      const oldRating = entry?.oldRating ?? entry?.old_rating ?? null;

      // EntrantHub's newRating IS the expected rating for unfinalized contests
      const newRating =
        entry?.newRating ??
        entry?.new_rating ??
        entry?.expectedRating ??
        entry?.predictedRating ??
        null;

      // Calculate the true delta mathematically
      let delta = null;
      if (newRating !== null && oldRating !== null) {
        delta = newRating - oldRating;
      } else {
        // Ultimate fallback just in case oldRating is missing (e.g., first contest)
        delta =
          entry?.delta ?? entry?.ratingChange ?? entry?.rating_change ?? null;
      }

      return {
        contestTitle: formatTitle(slug),
        rank: rank !== null ? Number(rank) : null,
        oldRating: oldRating !== null ? Number(oldRating.toFixed(2)) : null,
        newRating: newRating !== null ? Number(newRating.toFixed(2)) : null,
        delta: delta !== null ? Number(delta.toFixed(2)) : null,

        // 👇 Changed this from null to strictly mirror newRating
        expectedRating:
          newRating !== null ? Number(newRating.toFixed(2)) : null,

        source: "entranthub",
      };
    }

    console.log(
      "User found in API response, but rating fields were missing/empty.",
    );
    return null;
  } catch (e) {
    console.error("EntrantHub API Fetch Failed:", e);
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
  } catch {}

  // ── 2. Fetch directly from EntrantHub JSON API ─────────────────────────────
  const ratingData = await fetchEntrantHubAPI(slug, username);

  // Fallback if data isn't available yet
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

  // ── 3. Cache for 24 hours ──────────────────────────────────────────────────
  try {
    await redis.set(key, JSON.stringify(ratingData), { ex: 60 * 60 * 24 });
  } catch {}

  return NextResponse.json(ratingData);
}
