// lib/fetchRatingClient.ts
//
// Option 1: Client-side fetcher for EntrantHub rating data.
// Call this directly from a React component (use client) so the
// HTTP request originates from the user's browser — not Vercel's
// datacenter IPs which EntrantHub may block.
//
// Usage:
//   const data = await fetchRatingClient("weekly-contest-123", "your-username");

import { RatingData } from "@/app/api/contest/[slug]/rating/route";

function formatTitle(slug: string) {
    return slug
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

const ENTRANTHUB_URL = (slug: string, username: string) =>
    `https://api.entranthub.com/api/v1/contests/leetcode/contests/${slug}/rankings?limit=25&offset=0&userSlug=${encodeURIComponent(username)}`;

export async function fetchRatingClient(
    slug: string,
    username: string,
): Promise<RatingData> {
    const nullResult: RatingData = {
        contestTitle: formatTitle(slug),
        rank: null,
        oldRating: null,
        newRating: null,
        delta: null,
        expectedRating: null,
        source: "entranthub",
    };

    try {
        // ── Fetch directly from the browser (no server hop) ───────────────────
        // NOTE: If this throws a CORS error in the browser console, EntrantHub
        // blocks cross-origin requests too — in that case, move to Option 4
        // (Edge runtime) or Option 3 (proxy). Report the exact error back.
        const res = await fetch(ENTRANTHUB_URL(slug, username), {
            method: "GET",
            headers: {
                Accept: "application/json, text/plain, */*",
                "Accept-Language": "en-US,en;q=0.9",
                // NOTE: Browsers block setting Origin/Referer manually in fetch()
                // for security reasons — that's fine, the browser sends its own.
            },
            signal: AbortSignal.timeout(8000),
        });

        console.log(`[EntrantHub Client] Status: ${res.status}`);

        if (!res.ok) {
            console.error(`[EntrantHub Client] Non-OK: ${res.status}`);
            return nullResult;
        }

        const rawText = await res.text();
        console.log(`[EntrantHub Client] Body (first 500):`, rawText.slice(0, 500));

        let jsonData: any;
        try {
            jsonData = JSON.parse(rawText);
        } catch {
            console.error(`[EntrantHub Client] Response was not JSON.`);
            return nullResult;
        }

        // ── Normalise into candidates array ───────────────────────────────────
        const candidates: any[] = [];

        if (Array.isArray(jsonData)) {
            candidates.push(...jsonData);
        } else if (jsonData && typeof jsonData === "object") {
            if (Array.isArray(jsonData.data)) candidates.push(...jsonData.data);
            if (Array.isArray(jsonData.rankings)) candidates.push(...jsonData.rankings);
            if (Array.isArray(jsonData.results)) candidates.push(...jsonData.results);
            if (Array.isArray(jsonData.items)) candidates.push(...jsonData.items);
            if (jsonData.username || jsonData.userSlug || jsonData.handle)
                candidates.push(jsonData);
        }

        // ── Find matching user ────────────────────────────────────────────────
        for (const entry of candidates) {
            const entryUser: string =
                entry?.userSlug ?? entry?.username ?? entry?.user ?? entry?.handle ?? "";

            if (entryUser.toLowerCase() !== username.toLowerCase()) continue;

            const rank = entry?.rank ?? entry?.ranking ?? null;
            const oldRating = entry?.oldRating ?? entry?.old_rating ?? null;
            const newRating =
                entry?.newRating ??
                entry?.new_rating ??
                entry?.expectedRating ??
                entry?.predictedRating ??
                null;

            let delta: number | null = null;
            if (newRating !== null && oldRating !== null) {
                delta = newRating - oldRating;
            } else {
                delta =
                    entry?.delta ?? entry?.ratingChange ?? entry?.rating_change ?? null;
            }

            return {
                contestTitle: formatTitle(slug),
                rank: rank !== null ? Number(rank) : null,
                oldRating: oldRating !== null ? Number(Number(oldRating).toFixed(2)) : null,
                newRating: newRating !== null ? Number(Number(newRating).toFixed(2)) : null,
                delta: delta !== null ? Number(Number(delta).toFixed(2)) : null,
                expectedRating: newRating !== null ? Number(Number(newRating).toFixed(2)) : null,
                source: "entranthub",
            };
        }

        console.warn(`[EntrantHub Client] User "${username}" not found in response.`);
        return nullResult;
    } catch (e) {
        console.error("[EntrantHub Client] Exception:", e);
        return nullResult;
    }
}