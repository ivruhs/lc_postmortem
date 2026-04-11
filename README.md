# LeetCode Post-Mortem Engine 🔬

> **Deep forensic analysis for LeetCode Weekly & Biweekly contests.**
> Know exactly where your rank was won or lost — down to the minute, the problem, and the wrong attempt.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Redis](https://img.shields.io/badge/Upstash-Redis-red?logo=redis)](https://upstash.com/)
[![Gemini AI](https://img.shields.io/badge/Google-Gemini_AI-4285F4?logo=google)](https://ai.google.dev/)

---

## Table of Contents

1. [What Is This?](#what-is-this)
2. [Why Does This Exist?](#why-does-this-exist)
3. [Key Features](#key-features)
4. [Architecture Overview](#architecture-overview)
5. [Data Pipeline](#data-pipeline)
6. [Analytics Engine — Deep Dive](#analytics-engine--deep-dive)
7. [AI Integration](#ai-integration)
8. [Storage & Optimization](#storage--optimization)
9. [Tech Stack](#tech-stack)
10. [Getting Started](#getting-started)
11. [Deployment (Vercel)](#deployment-vercel)
12. [Environment Variables](#environment-variables)
13. [API Reference](#api-reference)
14. [Design Decisions](#design-decisions)
15. [Limitations & Known Issues](#limitations--known-issues)
16. [Future Roadmap](#future-roadmap)
17. [License](#license)

---

## What Is This?

LeetCode shows you a rank after each contest. A single number. No context.

**This engine dissects that rank** — it fetches the complete leaderboard (all 40,000–45,000 participants), replays the entire contest timeline, and generates a research-grade analysis report covering:

- **Where** you lost time (per-problem breakdown with WA penalty quantification)
- **When** your rank changed (minute-by-minute trajectory over the full 90 minutes)
- **What if** you had solved faster, or solved one more problem (counterfactual simulator)
- **Who** you competed against (score-cohort statistics)
- **Why** you placed where you did (AI-powered + deterministic coaching insights)
- **How** you've improved over time (historical rating/rank trends)

---

## Why Does This Exist?

LeetCode contests have 40,000+ participants. After a contest ends, you see:

```
Rank: 4,231 / 42,567
Score: 12
Finish Time: 1:14:23
```

**But you have no idea:**
- Was that finish time fast or slow for score-12?
- Which problem cost you the most rank positions?
- What if you hadn't had those 2 wrong attempts?
- How does this week compare to your last 10 contests?

This engine answers all of those questions using the **exact same data** LeetCode uses internally — fetched directly from their contest ranking API.

---

## Key Features

### 1. 📊 Time Loss Breakdown (`computeTimeBreakdown`)

For each of the 4 contest problems, the engine computes:

| Metric | How It's Computed |
|--------|-------------------|
| **Your Time** | `AC_timestamp - contest_start + (failCount × 300s)` — effective time including WA penalty |
| **Median Time** | Middle value of all solvers' effective times for that problem |
| **P75 Time** | 75th percentile — if you're above this, you were slow |
| **Rank Positions Lost** | Counterfactual: if you'd solved at median speed, how many fewer people would have beaten you? |

**Math detail — Rank Positions Lost:**
```
timeSaved = myTime - medianTime
counterfactualFinishTime = myFinishTime - timeSaved
rankPositionsLost = count(participants where p.score > myScore
                          OR (p.score == myScore AND p.finishTime < counterfactualFinishTime))
                    - actualRank
```

### 2. 📈 Rank Trajectory (`computeRankTrajectory`)

A minute-by-minute simulation of your rank from t=0 to t=90 minutes.

**How it works:**
- For each minute `t` from 0 to 90:
  1. Compute your score at time `t` (sum of credits for all ACs submitted before `t`)
  2. Compute your effective finish time at `t` (last AC timestamp + WA penalties)
  3. Count how many participants beat you at time `t` using the **exact LeetCode tiebreaker**: higher score wins, ties broken by earlier effective finish time
  4. That count + 1 = your rank at minute `t`

**Complexity:** O(91 × N) where N = number of participants. With 40K participants, this is ~3.6M comparisons — computed in ~800ms on a Vercel serverless function.

### 3. 🧪 What-If Simulator (`WhatIfSimulator.tsx`)

A client-side interactive tool that answers: "What would my rank be if I had scored X with finish time Y?"

**How it works:**
- The server pre-computes `precomputedScores`: an array of `{score, finishTime}` for **every participant**, sorted by score descending, then finish time ascending
- The client binary-searches through this array to find the counterfactual rank for any hypothetical score/time combination
- Uses the same tiebreaker as LeetCode: `score DESC, finishTime ASC`

### 4. 👥 Cohort Statistics (`computeCohortStats`)

Groups you with all other contestants who scored the **same points**, then tells you:
- **Cohort size**: How many people had your exact score
- **Median finish time**: The typical finish time for your score tier
- **Your percentile**: Were you fast or slow relative to your cohort?

**Why this matters:** If you're in the bottom 30% of your score cohort, that means **just executing faster** (not solving more problems) would have significantly improved your rank.

### 5. 🏗️ Problem Funnel (`computeProblemFunnel`)

Shows the "difficulty cliff" across the 4 problems:
- **Solve rate**: What % of all participants solved each problem
- **Median solve time**: How long it typically took
- **Rank separator**: The problem with the lowest solve rate above 15% — cracking this is the single highest-impact action you can take

### 6. 🏷️ Weakness Tags (`computeWeaknessTags`)

Cross-references your slow/unsolved problems with LeetCode's **topic tags** (fetched via GraphQL):
- Tags like "Dynamic Programming", "Binary Search", "Graph" etc.
- Severity: `dnf` (didn't solve) or `slow` (solved but slower than P75)

### 7. 🤖 AI Coach (`/api/contest/explain`)

Uses **Google Gemini 2.5 Flash-Lite** (free tier) to generate a narrative analysis:
- Receives the deterministic facts (rank, solve times, weaknesses)
- Produces a headline + 3–5 actionable bullet points
- **Graceful fallback**: If Gemini is rate-limited or unavailable, the UI automatically shows the deterministic `coachInsights` generated by `compute.ts`

### 8. 📉 Historical Dashboard (`/user/[username]/history`)

Fetches your contest history from LeetCode's GraphQL API and displays:
- **Rating curve** with LeetCode badge thresholds (Knight ⚔️ at 1850+, Guardian 🛡️ at 2250+)
- **Biggest Jump**: Maximum positive rating delta you've ever achieved
- **Total Solved**: Sum of all `problemsSolved` across all attended contests
- **Average Rank**: Mean rank over your last 10 contests
- **Streak detection**: Consecutive rating gains or drops

### 9. ⚔️ Head-to-Head Comparison (`/contest/[slug]/compare`)

Side-by-side analysis of two users in the same contest. Shows per-problem time deltas, rank difference, and where each user was faster.

### 10. 🖼️ Share Card

Premium dark-themed OG-image card (1200×630px) with:
- Performance grade (S/A+/A/B+/B/C based on percentile)
- 6 stat cells (Score, Solved, Time, Penalty, Fast Qs, Slow Qs)
- Color-coded per-problem time bars
- Downloadable as PNG via `html2canvas`

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         Client (Browser)                     │
│                                                              │
│  page.tsx ──────► ResultsPageClient.tsx                      │
│                     ├─ ContestHeader         (summary stats) │
│                     ├─ TimeBreakdownChart    (recharts bar)  │
│                     ├─ RankTrajectoryChart   (recharts line) │
│                     ├─ WhatIfSimulator       (interactive)   │
│                     ├─ CohortSection         (stat cards)    │
│                     ├─ ProblemFunnelChart    (solve rates)   │
│                     ├─ WeaknessSummary       (tag badges)    │
│                     ├─ CoachSection          (AI + fallback) │
│                     └─ ShareCard             (export PNG)    │
└──────────────────────────┬──────────────────────────────────┘
                           │ SSR / API calls
┌──────────────────────────▼──────────────────────────────────┐
│                      Next.js Server                          │
│                                                              │
│  /api/contest/analyze  ─► computeContestAnalysis()          │
│  /api/contest/explain  ─► Google Gemini AI                  │
│  /api/contest/[slug]/rating ─► EntrantHub API               │
│  /api/user/[username]/history ─► LeetCode GraphQL           │
│                                                              │
│  lib/compute.ts        ─► Pure math (zero side effects)     │
│  lib/leetcode.ts       ─► LeetCode GraphQL + REST client    │
│  lib/redis.ts          ─► Upstash Redis + gzip compression  │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│                      Data Sources                            │
│                                                              │
│  LeetCode Contest Ranking API  (REST, paginated, 25/page)   │
│  LeetCode GraphQL API          (contest info, user history) │
│  EntrantHub JSON API           (rating change after contest)│
│  Upstash Redis                 (compressed dataset storage) │
│  Google Gemini                 (AI insights, optional)      │
└─────────────────────────────────────────────────────────────┘
```

---

## Data Pipeline

### Phase 1: Indexing (Full Fetch)

When a contest is first requested, the engine triggers a full indexing job:

```
1. Fetch contest metadata (4 problems, start time, duration)    ─── GraphQL
2. Fetch problem tags for all 4 problems                        ─── GraphQL
3. Fetch page 1 of ranking (25 participants + total count)      ─── REST API
4. Calculate totalPages = ceil(totalParticipants / 25)           ─── ~1,600-1,800 pages
5. Fetch all remaining pages with rate-limit handling            ─── REST API
   - 500ms delay between requests
   - 30s pause every 50 pages
   - 5-min backoff on 429/403
   - Checkpoint every 50 pages (resume on crash)
6. Compress final dataset with gzip (~85% reduction)
7. Store compressed dataset in Redis (TTL: 14 days)
```

**Total time:** 5–15 minutes for ~1,700 pages (42,500 participants).

### Phase 2: Analysis (Per-User Computation)

When a user requests analysis for a contest:

```
1. Decompress dataset from Redis (~1MB → ~8MB JSON)            ─── ~50ms
2. Find user in participants array                               ─── O(N) scan
3. Run computeContestAnalysis() with all 6 analytics modules    ─── ~800ms
4. Return full ContestAnalysis JSON to client                    ─── ~200KB
```

**No per-user caching** — recomputation from compressed data is fast enough (~800ms) and avoids 1.4MB cache entries per user that would flood Redis.

### Phase 3: Rendering

The client receives the `ContestAnalysis` object and renders it using 9 specialized React components. The What-If simulator is fully client-side (uses the `precomputedScores` array shipped from the server).

---

## Analytics Engine — Deep Dive

### LeetCode's Ranking Algorithm (Replicated Exactly)

LeetCode ranks contestants by:
1. **Higher score wins** (each problem has a credit: 3, 4, 5, 6 or 7 for Q1–Q4)
2. **Ties broken by earlier finish time** (lower is better)
3. **Finish time = last AC timestamp + (total WA count × 5 minutes)**

The engine replicates this exactly:

```typescript
// From lib/compute.ts — used in every ranking comparison
const effectiveFinishTime = lastAcTimestamp - contestStartTime + totalWAs * 300;
```

Every feature — time breakdown, rank trajectory, what-if, cohort stats — uses this formula consistently. All times displayed in the UI are **effective times** (including WA penalty), and this is explicitly labeled.

### Statistical Methods

| Feature | Method | Notes |
|---------|--------|-------|
| Median time | Middle element of sorted array | Population median (not sample) |
| P75 time | Element at `floor(n * 0.75)` index | Upper quartile threshold |
| Cohort percentile | `(slower_than_me / cohort_total) × 100` | Within same-score group |
| Solve rate | `solvers_count / total_participants × 100` | Uses full dataset population |
| Rank separator | Problem with lowest solve rate > 15% | Heuristic for the "difficulty cliff" |

### Data Integrity Guarantees

- **Full indexing only**: The engine fetches **all 40K–45K participants**. No sampling.
- **Exact ranks**: Every rank shown is computed from the complete leaderboard, not estimated.
- **Lossless compression**: gzip is a lossless algorithm. `JSON → gzip → base64 → Redis → base64 → gunzip → JSON` produces identical bytes.

---

## AI Integration

### Provider: Google Gemini 2.5 Flash-Lite (Free Tier)

```
Client ──► POST /api/contest/explain ──► Google Gemini API
                                          │
                                          ▼
                     { headline: "...", bullets: ["...", ...] }
```

### Prompt Design

The prompt sends **only deterministic facts** to Gemini:
- Rank, total participants, percentile
- Problems solved, wrong attempts
- Weak topics (from tag analysis)
- Pre-computed insights (for reference, not repetition)

Gemini is instructed to **synthesize** (not repeat) and produce **actionable** takeaways.

### Fallback Mechanism

```
CoachSection.tsx
  └─ try: fetch /api/contest/explain
        └─ success: show AI headline + bullets
        └─ failure (429, timeout, parse error):
              show deterministic coachInsights from compute.ts
```

The deterministic insights are **always generated** by `generateCoachInsights()` regardless of whether AI is available. The AI layer is purely supplementary.

---

## Storage & Optimization

### Redis Key Inventory

| Key Pattern | Type | Size | TTL |
|---|---|---|---|
| `contest:{slug}:full` | gzip-compressed dataset | ~0.8–1.0 MB | 14 days |
| `contest:{slug}:status` | String ("ready"/"indexing") | ~10 bytes | 14 days |
| `contest:{slug}:indexProgress` | JSON progress object | ~50 bytes | 24 hours |
| `contest:{slug}:rating:{user}` | Rating change data | ~500 bytes | 12 hours |
| `user:{username}:history` | Contest history | ~5–20 KB | 30 minutes |
| `recent:contests` | List of slugs | ~200 bytes | Persistent |

### Compression Results

| Contest | Raw JSON | Compressed | Savings |
|---------|----------|------------|---------|
| weekly-contest-491 | 7.5 MB | 1.0 MB | 86.8% |
| weekly-contest-493 | 7.6 MB | 1.0 MB | 86.2% |
| weekly-contest-495 | 6.8 MB | 0.9 MB | 86.3% |
| weekly-contest-496 | 6.5 MB | 0.9 MB | 85.6% |
| **Average** | **~7.0 MB** | **~0.95 MB** | **~86%** |

### What Was Optimized

1. **gzip compression** on all stored datasets (85–87% reduction)
2. **Removed dead result cache** that was 1.4 MB per user per contest (written but never read)
3. **Removed per-user analysis cache** (each was ~1.4 MB due to `precomputedScores` containing 40K entries)
4. **Shortened TTLs** (full datasets: 30d → 14d, ratings: 24h → 12h, temp keys: 24h → 12h)
5. **Temp key cleanup on failure** (prevents orphaned 80 MB checkpoint arrays)

**Net result:** 6 contests now use **~6 MB total** (was ~42 MB+ and growing).

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Framework** | Next.js 16 (App Router, Turbopack) | Server components for data-heavy pages, API routes for computation |
| **Language** | TypeScript 5 (strict mode) | Type safety for complex analytics interfaces |
| **Styling** | Vanilla CSS + CSS Variables | Custom design system with dark mode support |
| **Charts** | Recharts | Declarative charting for trajectory/breakdown/funnel |
| **Data Store** | Upstash Redis | Serverless-compatible, REST API, no persistent connections needed |
| **AI** | Google Gemini 2.5 Flash-Lite | Free tier, fast, structured JSON output |
| **Data Fetching** | `got-scraping` (ranking), `fetch` (GraphQL) | Anti-bot bypass for LeetCode ranking API |
| **Compression** | Node.js `zlib` (gzip) | 85%+ compression on JSON datasets |
| **Image Export** | `html2canvas` | Client-side PNG generation for share cards |
| **Fonts** | Space Mono + Fraunces + Manrope (Google Fonts) | Research-paper aesthetic |

---

## Getting Started

### Prerequisites

- Node.js 20+
- npm 9+
- An [Upstash Redis](https://upstash.com) database (free tier works)

### Installation

```bash
git clone https://github.com/yourusername/lc-postmortem.git
cd lc-postmortem
npm install
```

### Configuration

Create a `.env.local` file:

```env
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-rest-token
UPSTASH_REDIS_TCP_URL=rediss://default:your-token@your-redis.upstash.io:6379
ADMIN_SECRET=your-admin-secret
GEMINI_API_KEY=your-gemini-api-key  # Optional — AI features degrade gracefully
```

### Development

```bash
npm run dev     # Start Next.js dev server at http://localhost:3000
```

### Indexing a Contest

Contests must be indexed before analysis. Use the admin panel (`/admin`) or:

```bash
# Via API (programmatic)
curl -X POST http://localhost:3000/api/admin/index \
  -H "Content-Type: application/json" \
  -H "x-admin-secret: your-secret" \
  -d '{"slug": "weekly-contest-496"}'
```

Full indexing takes 5–15 minutes per contest.

### Migration (Compression)

To compress existing uncompressed data:

```bash
npm run migrate:compress
```

---

## Deployment (Vercel)

### Yes, this deploys directly to Vercel. Here's how:

#### 1. Push to GitHub

```bash
git add -A && git commit -m "Initial deploy" && git push origin main
```

#### 2. Import on Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Framework: **Next.js** (auto-detected)
4. Build command: `next build` (default)

#### 3. Set Environment Variables

In Vercel dashboard → Settings → Environment Variables, add:

| Variable | Required |
|----------|----------|
| `UPSTASH_REDIS_REST_URL` | ✅ |
| `UPSTASH_REDIS_REST_TOKEN` | ✅ |
| `UPSTASH_REDIS_TCP_URL` | ✅ |
| `ADMIN_SECRET` | ✅ |
| `GEMINI_API_KEY` | Optional |

#### 4. Deploy

Click **Deploy**. Vercel handles the rest.

#### Important Notes for Vercel

- **Serverless function timeout**: The analyze route can take up to 60 seconds for large datasets. Vercel Pro plan supports up to 60s; Hobby plan is 10s. The `analyze` route decompresses ~1 MB and computes in ~800ms, which is well within Hobby limits.
- **Full indexing on Vercel**: The `cron-indexer` is triggered via fire-and-forget from the API route. On Vercel Hobby, the background function will be killed after 10s. For indexing, you'll need:
  - **Option A**: Run the indexer locally (`npm run index:manual`) and deploy only the web app to Vercel
  - **Option B**: Use Vercel Pro (60s timeout) or Vercel Cron Jobs
  - **Option C**: Index locally, let the compressed data persist in Redis, and queries work on Vercel

---

## Environment Variables

| Variable | Description | Required |
|----------|------------|----------|
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint | Yes |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token | Yes |
| `UPSTASH_REDIS_TCP_URL` | Upstash Redis TCP URL (for BullMQ workers) | Yes |
| `ADMIN_SECRET` | Secret for admin panel + indexing API | Yes |
| `GEMINI_API_KEY` | Google AI Studio API key for AI insights | No (degrades gracefully) |

---

## API Reference

### `POST /api/contest/analyze`

Triggers analysis for a user in a contest.

**Request:**
```json
{ "username": "tourist", "contestSlug": "weekly-contest-496" }
```

**Response (ready):**
```json
{
  "status": "ready",
  "data": { /* ContestAnalysis object */ }
}
```

**Response (indexing):**
```json
{
  "status": "indexing",
  "progress": { "pct": 45, "page": 720, "total": 1680 }
}
```

### `POST /api/contest/explain`

AI-generated contest debrief.

**Request:**
```json
{
  "username": "tourist",
  "slug": "weekly-contest-496",
  "isExact": true,
  "facts": { "rank": 1, "totalParticipants": 42000, ... }
}
```

### `GET /api/user/[username]/history`

Returns contest history with computed stats.

### `GET /api/contest/[slug]/rating?user=[username]`

Returns rating change for a user after a specific contest (proxied from EntrantHub).

### `GET /api/contest/[slug]/status`

Returns indexing status and progress.

### `POST /api/admin/index`

Triggers full indexing for a contest. Requires `x-admin-secret` header.

---

## Design Decisions

### Why full indexing instead of sampling?

We initially supported a **stratified sampling** approach (200 pages out of ~1,700) for faster results. However:

1. Sampling introduced ±300 rank estimation error
2. The What-If simulator was less accurate with incomplete data
3. Users expected exact numbers for a post-mortem tool
4. With gzip compression, the full dataset is only ~1 MB — storage is no longer a concern

**Decision: Always fetch exact data. Accuracy is non-negotiable for an analytics tool.**

### Why no per-user analysis caching?

Each `ContestAnalysis` object is ~1.4 MB because `whatIfData.precomputedScores` contains `{score, finishTime}` for all 40K participants. Caching 100 users × 2 contests = **280 MB** — more than the dataset itself.

Instead, we recompute from the compressed dataset each time (~800ms). This is fast enough and keeps Redis storage fixed regardless of user count.

### Why gzip over LZ4/Snappy?

gzip achieves 85–87% compression on our JSON data. LZ4 is faster but compresses only ~60–70%. Since we compress once (at indexing) and decompress on-demand (50ms), compression ratio matters more than decompression speed.

### Why Gemini over GPT-4o?

- **Free tier**: Gemini 2.5 Flash-Lite offers generous free usage. GPT-4o-mini costs $0.15/1M tokens.
- **Structured output**: Gemini's `responseMimeType: "application/json"` guarantees valid JSON.
- **Graceful degradation**: The fallback mechanism means AI quality doesn't affect core functionality.

### Why Upstash Redis over Postgres?

- **Serverless-native**: No connection pooling needed. Upstash uses HTTP/REST.
- **Simplicity**: One data store for everything (datasets, caches, progress, status).
- **Speed**: Sub-millisecond reads for cached data.
- **Cost**: Free tier (256 MB) is sufficient with compression.

---

## Limitations & Known Issues

### API Dependencies

| Dependency | Risk | Mitigation |
|------------|------|------------|
| LeetCode Ranking API | Rate-limited, may block scrapers | `got-scraping` with retry logic, 30s pauses |
| LeetCode GraphQL | May change query schema | Minimal queries, fail-fast |
| EntrantHub API | Third-party, may go offline | Best-effort fetch, UI works without rating data |
| Google Gemini | Free tier has rate limits (429) | Automatic fallback to deterministic insights |

### Performance

- **Rank Trajectory computation**: O(91 × N) where N ≈ 40K. Takes ~800ms. Could be optimized with pre-sorting but hasn't been necessary.
- **Full indexing**: 5–15 minutes per contest due to rate limiting. Runs in background.

### Accuracy Caveats

- **Finish time**: LeetCode's `finishTime` field already includes WA penalty. The engine uses this consistently.
- **Rating bands**: The Knight (1850+) and Guardian (2250+) thresholds are LeetCode's official badge cutoffs as of 2026. These may change.
- **Problem Funnel solve rates**: Computed from the full dataset, so they're exact.

### Vercel-Specific

- **Hobby plan (10s timeout)**: Full indexing won't complete. Index locally and deploy only the web app.
- **Pro plan (60s timeout)**: Analysis works fine (~800ms). Indexing may still timeout for large contests.

---

## Future Roadmap

- [ ] **Automated contest discovery**: Detect new weekly/biweekly contests and auto-index
- [ ] **Test suite**: Jest/Vitest tests for `lib/compute.ts` — the highest-impact quality assurance investment
- [ ] **Rating prediction**: Estimate rating change based on performance vs. historical data
- [ ] **Multi-contest trends**: "Your Q4 solve rate over the last 10 contests" type analysis
- [ ] **Mobile-responsive share cards**: Dynamic sizing for mobile screenshots

---

## License

MIT

---

<p align="center">
  Built with 🧠 by <a href="https://github.com/yourusername">Subham Prasad</a>
  <br/>
  <em>Because a rank without context is just a number.</em>
</p>
