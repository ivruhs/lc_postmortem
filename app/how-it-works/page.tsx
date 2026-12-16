import type { Metadata } from "next";
import Link from "next/link";
import { listContests } from "@/lib/storage";
import { fmtInt } from "@/lib/format";
import Section from "@/components/ui/Section";

export const metadata: Metadata = {
  title: "How it works",
  description: "The data pipeline, ranking maths and engineering decisions behind LC Post-Mortem.",
};

const PIPELINE = [
  { k: "Ingest", t: "Indexer", d: "Concurrent page pool pulls all ~1,300 leaderboard pages. Shared exponential backoff on 403/429, append-only checkpoint so crashes resume." },
  { k: "Store", t: "Columnar gzip", d: "Each participant becomes a compact tuple with contest-relative seconds. ~33k contestants → ~600 KB, committed with the app." },
  { k: "Index", t: "Rank index", d: "Finish times grouped by score and sorted once. Any hypothetical (score, time) is ranked with one binary search." },
  { k: "Analyze", t: "Report engine", d: "Pure TypeScript, no I/O. Every standing at every minute is indexed once per contest, so a full report — trajectory, root causes, cohorts, counterfactuals — takes about a millisecond." },
  { k: "Render", t: "Next.js", d: "Contest pages are prerendered; each report renders on its first visit and is then served from the CDN cache, so repeat visits cost nothing." },
];

const DECISIONS = [
  ["Files over a database", "The original version kept datasets in Upstash Redis. The free database was deleted after a period of inactivity and the site went dark. Snapshots now ship inside the repo, so the deployed app has no runtime dependencies and costs nothing. Redis remains an optional backend for on-demand indexing."],
  ["Exact data, never sampled", "Sampling 1 in 8 pages produced rank errors of ±300. A full contest is only ~600 KB compressed, so there is no reason to approximate."],
  ["Ship the question, not the dataset", "The What-If simulator used to send all ~33k participants to the browser (1.4 MB). It now sends only the finish times at the handful of scores the user could actually reach — usually a few kilobytes."],
  ["No AI in the loop", "Every finding is generated deterministically from the leaderboard, so every sentence on a report can be traced back to a number."],
  ["Live leaderboard vs rating rank", "Ranks here are the public leaderboard at indexing time. When LeetCode later computes ratings it removes accounts it flags, so the rank in a user's rating history can be a little better. The rating change shown in each report comes straight from that official history."],
  ["Handles, not display names", "LeetCode's ranking API now returns display names in the `username` field — over 1,000 collide per contest. The indexer keys everyone on `user_slug`, the unique handle in the profile URL."],
];

export default async function HowItWorks() {
  const contests = await listContests();
  const people = contests.reduce((s, c) => s + c.totalParticipants, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <header className="rise pt-14">
        <p className="eyebrow">Methodology · for the curious and the skeptical</p>
        <h1 className="display mt-4 text-5xl sm:text-7xl">
          How the <span className="text-signal">autopsy</span> works.
        </h1>
        <p className="hand mt-3 -rotate-1 text-3xl">(no actual bodies involved)</p>
        <p className="mt-6 text-lg leading-relaxed text-ink-2">
          Post-Mortem rebuilds a contest from LeetCode&apos;s public leaderboard — {fmtInt(people)} contestants across{" "}
          {contests.length} contests so far — and replays it with the same ordering rules LeetCode uses. Everything below runs on
          free tiers with zero paid infrastructure.
        </p>
      </header>

      <div className="mt-20 flex flex-col gap-24">
        <Section n="1" title="The pipeline">
          <ol className="relative flex flex-col gap-0">
            {PIPELINE.map((s, i) => (
              <li key={s.k} className="grid grid-cols-[28px_1fr] gap-4">
                <div className="flex flex-col items-center">
                  <span className={`mt-1 h-4 w-4 rounded-full border-2 border-ink ${i === 0 ? "bg-signal" : "bg-surface"}`} />
                  {i < PIPELINE.length - 1 && <span className="w-[2px] flex-1 bg-ink" />}
                </div>
                <div className="pb-7">
                  <p className="font-mono text-xs font-bold text-signal">{String(i + 1).padStart(2, "0")} · {s.k.toUpperCase()}</p>
                  <p className="mt-1 text-lg font-bold text-ink">{s.t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section n="2" title="The ranking rule">
          <p className="text-ink-2">LeetCode orders contestants by score, then by an effective finish time:</p>
          <pre className="panel ruled mt-5 overflow-x-auto py-5 pl-16 pr-5 font-mono text-[15px] font-bold leading-9 text-ink">
{`finish = time of last accepted submission
       + 5 min × wrong attempts on problems you solved

rank(score, finish) = 1 + #{ people with a higher score }
                        + #{ people with the same score and an earlier finish }`}
          </pre>
          <p className="mt-4 text-ink-2">
            The engine re-derives every official rank from raw submissions with this rule. Across Weekly Contest 526 it
            reproduces <span className="hl font-bold text-ink">all 20,587 scoring participants exactly</span>; the only differences are
            contestants tied to the same second, whom LeetCode orders internally. The test suite brute-forces the same check on
            synthetic contests.
          </p>
        </Section>

        <Section n="3" title="Counterfactuals">
          <div className="grid gap-[2px] overflow-hidden rounded border-2 border-ink bg-ink sm:grid-cols-3">
            {[
              ["Unsolved problem", "Add its credit, assume an accept at the field's median time, keep your penalties."],
              ["Wrong attempts", "Same score, finish = your last accept with the penalty removed."],
              ["Slow problem", "Pull your finish earlier by the gap to the field median — but never by more than the time you actually spent on that problem since your previous accept."],
            ].map(([t, d]) => (
              <div key={t} className="bg-surface p-5">
                <p className="font-bold text-ink">{t}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-ink-2">
            Each scenario is ranked against the real leaderboard with an O(log n) lookup, so the root-cause list is exact rather
            than estimated, and the What-If sliders recompute instantly in the browser.
          </p>
        </Section>

        <Section n="4" title="Design decisions">
          <dl className="panel flex flex-col divide-y-2 divide-dashed divide-line px-5">
            {DECISIONS.map(([t, d]) => (
              <div key={t} className="grid gap-2 py-5 sm:grid-cols-[220px_1fr] sm:gap-8">
                <dt className="font-bold text-ink">{t}</dt>
                <dd className="text-sm leading-relaxed text-ink-2">{d}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section n="5" title="Stack">
          <ul className="grid gap-[2px] overflow-hidden rounded border-2 border-ink bg-ink font-mono text-sm sm:grid-cols-2">
            {[
              ["Framework", "Next.js 16 · React 19 · TypeScript"],
              ["Charts", "Hand-built SVG on ECG paper"],
              ["Data", "LeetCode GraphQL + ranking API"],
              ["Storage", "gzip snapshots (+ optional Upstash Redis)"],
              ["Hosting", "Vercel Hobby — $0"],
              ["Quality", "Vitest property checks vs brute force"],
            ].map(([k, v]) => (
              <li key={k} className="flex justify-between gap-4 bg-surface px-4 py-3">
                <span className="text-ink-3">{k}</span>
                <span className="text-right font-bold text-ink">{v}</span>
              </li>
            ))}
          </ul>
        </Section>

        <div className="panel taped flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="display text-2xl">See it on a real body.</p>
          <Link href="/#cases" className="btn btn-primary">Open a case file →</Link>
        </div>
      </div>
    </div>
  );
}
