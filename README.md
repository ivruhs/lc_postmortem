<div align="center">

<img src="docs/logo.svg" width="88" alt="Post-Mortem toe-tag logo" />

# Post-Mortem

### Every LeetCode rank has a cause of death.

A full autopsy of any LeetCode weekly or biweekly contest — rebuilt from the **complete leaderboard**,
replayed minute by minute, with every lost place traced back to the mistake that cost it.

[![Live demo](https://img.shields.io/badge/live%20demo-lc.shubhamprasad.in-d0352b?style=for-the-badge)](https://lc.shubhamprasad.in)

[![CI](https://github.com/ivruhs/lc_postmortem/actions/workflows/ci.yml/badge.svg)](https://github.com/ivruhs/lc_postmortem/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-1c1a24?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-1c1a24?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-2f4bd0?logo=typescript&logoColor=white)
![Hosting cost](https://img.shields.io/badge/running%20cost-%240-1d7f46)
![License: MIT](https://img.shields.io/badge/license-MIT-736c7c)

[**Open a real case →**](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/ojynqlNos6) &nbsp;·&nbsp;
[How it works](#-how-it-works) &nbsp;·&nbsp;
[Run it locally](#-run-it-locally) &nbsp;·&nbsp;
[Methodology page](https://lc.shubhamprasad.in/how-it-works)

<br />

<img src="docs/hero.jpg" alt="Post-Mortem landing page: 'Every rank has a cause of death' with a live ECG-style rank chart" width="100%" />

</div>

<br />

## The idea

After a contest LeetCode gives you a single number — `#4,231 / 42,567` — and nothing else. Was your finish time fast for your
score? Which problem actually cost you? What would one fewer wrong answer have been worth?

**Post-Mortem answers those questions exactly.** It downloads the entire leaderboard (≈33,000 contestants per contest),
re-derives every rank with LeetCode's own ordering rule, and turns one contestant's result into an illustrated report:

- 🫀 **Vital signs** — your rank at every minute of the contest, drawn on ECG paper (yes, it flatlines until your first accept)
- 🩻 **Cause of death** — every fixable mistake, ranked by the *exact* number of places it cost
- ⚡ **Resuscitation** — flip "solve Q3 at minute 52" or "never submit a wrong answer" and get the exact alternate rank
- 🔎 **The evidence**, 👥 **Witnesses**, 🗒️ **Coroner's notes** — problem-by-problem forensics, your same-score lineup, and what to practise next

The design takes the name literally: a coroner's office of manila case files, typewritten forms, rubber stamps and toe tags.
The jokes are on the surface; every number underneath is exact.

<br />

## 🗂️ Try it without an account

Every contest ships with five curated **open cases** — real contestants whose reports tell a story. Click one:

| Case | What happened | Report |
|---|---|---|
| **The Lazarus case** | Flatlined for 70 minutes, then climbed **18,476 places** in the last 15 | [ojynqlNos6 →](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/ojynqlNos6) |
| **Death by wrong answer** | 20 wrong attempts, 100 penalty minutes, **7,073 places lost** | [Jdf6ul2hW4 →](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/Jdf6ul2hW4) |
| **The 1% line** | The very last person inside the top 1% | [KVWTBYc4lX →](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/KVWTBYc4lX) |
| **Textbook average** | Exactly halfway down a 32,554-person leaderboard | [PraneshPranat →](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/PraneshPranat) |
| **The sole survivor** | First place — all four problems in 5m 39s | [nafiz2026 →](https://lc.shubhamprasad.in/contest/weekly-contest-526/u/nafiz2026) |

Or type a few letters of any handle on the [home page](https://lc.shubhamprasad.in) — autocomplete searches all ~97,000
indexed contestants — or [pull a random body from the drawer](https://lc.shubhamprasad.in/contest/weekly-contest-526/random).

<p align="center">
  <img src="docs/case-files.jpg" alt="Five manila case folders, each stamped: Survived, Top 1%, Revived, Cause: WA, Typical" width="100%" />
</p>

<br />

## 🔬 A tour of the report

<img src="docs/report-header.jpg" alt="Report header: 'Cause of death: A slow Q1.' with a toe tag stamped A+" width="100%" />

<p align="center"><sub>Every report opens with a verdict and a toe tag. The grade is stamped on from the contestant's percentile.</sub></p>

### 1 · Vital signs

<img src="docs/vital-signs.jpg" alt="ECG-style rank chart: flat for 70 minutes, then four solves climbing from #18,880 to #731" width="100%" />

Rank at every minute, recomputed against all ~33,000 contestants with LeetCode's tie-breaking rules, on a log scale so that
`#20,000 → #10,000` and `#200 → #100` are both readable. Below it, a nurse's chart logs each accepted submission, its
penalty, and the rank before → after.

### 2 · Cause of death

<img src="docs/cause-of-death.jpg" alt="Ranked list of injuries with the places each one cost" width="100%" />

Each "injury" is an independent counterfactual ranked against the *real* leaderboard: an unsolved problem is assumed solved
at the field's median time; a slow solve is pulled to the median — **capped at the time actually spent on that problem**, so
time spent on earlier problems is never blamed on a later one.

### 3 · Resuscitation

<img src="docs/resuscitation.jpg" alt="What-if simulator: removing wrong answers moves the rank from #783 to #652, stamped REVIVED" width="100%" />

Exact what-if ranks, computed **in the browser** with a binary search over the finish times at each reachable score — the
page ships a few kilobytes, not the leaderboard.

### 4 · The evidence

<img src="docs/evidence.jpg" alt="Per-problem distributions of when the field got each problem accepted, with the subject's accept marked" width="100%" />

When the whole field got each problem accepted (2-minute bins), with this contestant's moment marked, plus effective time vs.
median and the percentage of solvers they beat.

### 5 · Witnesses &nbsp;·&nbsp; 6 · Coroner's notes

<img src="docs/witnesses.jpg" alt="Final-score histogram with 'you're here' annotation, same-score lineup bar and leaderboard neighbours" width="100%" />
<img src="docs/coroners-notes.jpg" alt="Findings on a pinned sticky note and prescribed practice topics as evidence tags" width="100%" />

<br />

## ⚔️ And more

<table>
<tr>
<td width="50%" valign="top">

**Joint autopsy** — any two contestants side by side, with a computed verdict
(*"…1 extra wrong attempt flipped it — without it, ojynqlNos6 wins"*).

<img src="docs/compare.jpg" alt="Head-to-head compare page with overlaid rank charts" />

</td>
<td width="50%" valign="top">

**Contest files** — field-wide stats, "the killer" problem, score distribution and the survivors' list.

<img src="docs/contest-overview.jpg" alt="Contest overview page for Weekly Contest 526" />

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Medical history** — a contestant's full rating curve from LeetCode, linked to every contest on file.

<img src="docs/history.jpg" alt="Rating history page with a rating curve" />

</td>
<td width="50%" valign="top">

**Toe-tag share cards** — every report has a generated Open Graph image, so links unfurl on LinkedIn, X and Slack.

<img src="docs/share-card.png" alt="Generated share card: 'Cause of death: A slow Q1.' with ECG strip and toe tag" />

</td>
</tr>
</table>

<p align="center">
  <img src="docs/mobile-home.jpg" alt="Mobile home page" width="32%" />
  &nbsp;&nbsp;
  <img src="docs/mobile-report.jpg" alt="Mobile report page" width="32%" />
  <br />
  <sub>Fully responsive — every page is checked at a 390&nbsp;px viewport.</sub>
</p>

<br />

## 🧠 How it works

```mermaid
flowchart LR
    A["LeetCode ranking API<br/>~1,300 pages / contest"] -->|"concurrent pool<br/>+ shared backoff<br/>+ checkpoints"| B[Indexer]
    B -->|"columnar tuples<br/>+ gzip"| C[("data/contests/*.json.gz<br/>~600 KB each")]
    C --> D["Rank index<br/>finish times sorted per score"]
    D --> E["Analysis engine<br/>pure TypeScript · ~1 ms"]
    E --> F["Next.js pages<br/>+ what-if model"]
    F --> G((Browser))
    H["LeetCode GraphQL"] -->|"rating history"| F
```

**The ranking rule, replicated exactly.** LeetCode orders by score, then by an effective finish time:

```text
finish = time of last accepted submission + 5 min × wrong attempts on solved problems

rank(score, finish) = 1 + #{ people with a higher score }
                        + #{ people with the same score and an earlier finish }
```

Re-deriving every rank from raw submissions reproduces **all 20,587 scoring participants of Weekly Contest 526 exactly**;
the only differences are contestants tied to the same second, whom LeetCode orders internally.

**Counterfactuals are exact, not estimated.** Finish times are grouped by score and sorted once, so ranking any hypothetical
`(score, finish)` is a single binary search — `O(log n)` per scenario, cheap enough to run live as you drag a slider.

<details>
<summary><b>Engineering notes</b> — the problems worth talking about</summary>

<br />

| Problem | What happened | Fix |
|---|---|---|
| **The database vanished** | The original version stored datasets in Upstash Redis. The free database was deleted after inactivity and the site went dark. | Contest snapshots are now gzipped files committed with the app. No runtime database, nothing to expire, $0. Redis remains an optional backend. |
| **The API changed shape** | LeetCode's ranking API began nesting submissions per row, switched to 0-based ranks, and turned `username` into a non-unique *display name* — 1,000+ collisions per contest. | The parser handles both shapes, derives rank from position, and keys every contestant on `user_slug`. |
| **The leaderboard moved mid-download** | Recent contests get reshuffled as flagged accounts are removed, so a page boundary can shift while you read it. | A repair pass re-fetches pages around duplicates, then ranks are re-derived from LeetCode's own ordering. |
| **1.4 MB to the browser** | The what-if simulator used to ship every participant's score and finish time. | It now ships only finish times at the scores the user could actually reach — usually a few KB. |
| **A subtle maths bug** | "Slow solve" savings were measured from contest start, so time spent on earlier problems was blamed on a later one (12% of slow-solve causes overstated). | Savings are capped at the time spent since the previous accept; a regression test asserts the bound. |
| **Ties** | ~27% of contestants share an exact-second finish with someone. | Reports show the official rank; counterfactuals break ties in the subject's favour. |

</details>

<br />

## 🧪 Quality

- **22 unit tests** (Vitest), including property checks that compare the rank index, the minute-by-minute trajectory and the
  what-if model against a **brute-force recomputation** on synthetic contests, plus codec round-trips and parser tests for
  both API shapes.
- **CI** runs lint, typecheck, tests and a production build on every push.
- Accessible by default: keyboard-navigable autocomplete (ARIA combobox), `role="switch"` toggles, live-region updates,
  `prefers-reduced-motion` respected, and chart values available as text.

<br />

## 🧰 Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) · React 19 · TypeScript (strict) |
| Styling | Tailwind CSS v4 · Archivo Expanded · Public Sans · Courier Prime · Caveat |
| Charts | Hand-built SVG — no chart library |
| Data | LeetCode ranking API + GraphQL, scraped with `got-scraping` |
| Storage | Gzipped snapshots in the repo (optional Upstash Redis) |
| Share images | `next/og` (Satori) |
| Testing | Vitest · GitHub Actions |
| Hosting | Render free tier behind Cloudflare (edge cache) — **$0** |

<br />

## 🚀 Run it locally

```bash
git clone https://github.com/ivruhs/lc_postmortem.git
cd lc_postmortem
npm install
npm run dev        # → http://localhost:3000, works immediately with the bundled contests
```

No environment variables are required. Optional:

```env
ADMIN_SECRET=...              # enables /admin (background indexing on a long-running server)
UPSTASH_REDIS_REST_URL=...    # optional shared cache / storage
UPSTASH_REDIS_REST_TOKEN=...
NEXT_PUBLIC_SITE_URL=...      # canonical URL for share images (auto-detected on Vercel)
```

### Adding a contest

```bash
npm run index -- weekly-contest-527            # one contest (~5 min, ~1,300 pages)
npm run index -- --latest 2 --skip-existing    # the newest contests you don't have yet
git add data/contests && git commit -m "data: add weekly-contest-527" && git push
```

The indexer runs a small concurrent pool with a shared exponential backoff on 403/429, appends every page to a checkpoint in
`.cache/index/` (Ctrl-C and re-run to resume), and repairs the leaderboard if it shifts mid-download. Snapshots are plain files,
so **indexed contests never expire**. A manual GitHub Action (`.github/workflows/index-contests.yml`) can do the same in CI.

### Deploy

Import the repository on [Vercel](https://vercel.com/new). No configuration is needed — the snapshots ship with every function.

It also runs as a plain Node server: build with `npm ci --include=dev && npm run build`, start with `npm start`, and set `NEXT_PUBLIC_SITE_URL`. The live demo at [lc.shubhamprasad.in](https://lc.shubhamprasad.in) runs that way on Render's free tier, behind a Cloudflare Worker that caches pages at the edge and shows a "waking up" page while Render starts after a quiet spell.

<details>
<summary><b>Scripts &amp; API</b></summary>

<br />

| Command | |
|---|---|
| `npm run dev` · `build` · `start` | Next.js |
| `npm test` | Vitest |
| `npm run lint` · `typecheck` | ESLint · TypeScript |
| `npm run index -- …` | Index contests |

| Endpoint | |
|---|---|
| `GET /api/contests` | Indexed contests with headline stats |
| `GET /api/contest/:slug/search?q=` | Handle autocomplete within a contest |
| `POST /api/contest/analyze` `{contestSlug, username}` | Full analysis as JSON |
| `GET /api/contest/:slug/rating?user=` | Official rating change, from LeetCode history |
| `GET /api/user/:username/history` | Rated contest history |
| `GET /api/contest/:slug/status` | `ready` · `indexing` · `not_indexed` |
| `POST /api/admin/index` | Index a contest in the background (`x-admin-secret`) |

</details>

<details>
<summary><b>Project layout</b></summary>

<br />

```text
app/                    routes — landing, contest, report, compare, history, how-it-works, admin, api
components/charts/      hand-built SVG charts (ECG rank strip, ridgeline, histogram, rating curve)
components/report/      report sections
components/ui/          design-system pieces (toe tag, stamp, section, stat grid)
lib/compute.ts          the analytics engine — pure functions, no I/O
lib/storage/            file + optional Redis storage, compact codec
lib/leetcode.ts         LeetCode ranking + GraphQL client
worker/                 indexer + CLI
data/contests/          committed contest snapshots
tests/                  Vitest suites
```

</details>

<br />

## ⚠️ Limitations

- Ranks reflect the public leaderboard when the contest was indexed. LeetCode later removes accounts it flags before
  computing ratings, so the rank in a user's rating history can be slightly better.
- People who registered but never submitted aren't on LeetCode's leaderboard, so they have no report.
- Topic tags come from LeetCode and are often missing for brand-new problems.
- Uses LeetCode's public, unofficial endpoints; not affiliated with LeetCode.

<br />

<div align="center">

Built by **Shubham Prasad** · [MIT License](LICENSE)

<sub>No contestants were harmed in the making of this project. Their ranks, however…</sub>

</div>
