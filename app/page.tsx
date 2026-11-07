import Link from "next/link";
import { listContests } from "@/lib/storage";
import { loadAnalysis, loadDataset } from "@/lib/data";
import { computeShowcase } from "@/lib/showcase";
import { contestLabel, fmtDate, fmtInt, shortContest, userPath } from "@/lib/format";
import AnalyzeForm from "@/components/AnalyzeForm";
import FlightPath from "@/components/charts/FlightPath";
import CaseFileCard from "@/components/CaseFileCard";
import Stamp from "@/components/ui/Stamp";

export const revalidate = 3600;

const CONTENTS = [
  ["Vital signs", "your rank at every minute, on ECG paper"],
  ["Cause of death", "every mistake, ranked by the places it cost"],
  ["Resuscitation", "flip a switch, get the exact alternate rank"],
  ["The evidence", "each problem vs. the whole field"],
  ["Witnesses", "the people who scored exactly what you did"],
  ["Coroner's notes", "plain-language findings and what to practise next"],
] as const;

export default async function Home() {
  const contests = await listContests();
  const latest = contests[0];
  const ds = latest ? await loadDataset(latest.slug) : null;
  const picks = ds ? computeShowcase(ds) : [];
  const hero = picks.find((p) => p.key === "clutch") ?? picks[0];
  const heroAnalysis = hero && latest ? await loadAnalysis(latest.slug, hero.username) : null;
  const totalPeople = contests.reduce((s, c) => s + c.totalParticipants, 0);
  const totalAccepted = contests.reduce((s, c) => s + c.solveCounts.reduce((a, b) => a + b, 0), 0);
  const flatline = heroAnalysis && heroAnalysis !== "no_user" ? heroAnalysis.trajectory.findIndex((v) => v !== null) - 1 : 0;

  return (
    <div className="overflow-x-clip">
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <p className="eyebrow rise">Office of the LeetCode Coroner · est. 2026</p>
        <h1 className="display rise mt-5 text-[3.1rem] sm:text-[5.6rem]" style={{ animationDelay: "60ms" }}>
          Every rank has a <span className="text-signal">cause of death.</span>
        </h1>
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-start">
          <div className="rise" style={{ animationDelay: "120ms" }}>
            <p className="max-w-xl text-lg leading-relaxed text-ink-2">
              LeetCode hands you one number and moves on. We pull the <span className="hl text-ink">entire leaderboard</span> —
              every contestant, every accepted submission — and perform a full autopsy: your vital signs minute by minute, the
              exact injuries that cost you places, and whether you could have been revived.
            </p>

            {contests.length > 0 && (
              <div className="panel taped mt-9 p-5 sm:p-6">
                <div className="mb-4 flex items-baseline justify-between border-b-2 border-ink pb-2">
                  <p className="font-mono text-sm font-bold uppercase tracking-wider">Request for autopsy</p>
                  <p className="font-mono text-[11px] text-ink-3">FORM PM-01</p>
                </div>
                <AnalyzeForm contests={contests} compact />
                {hero && latest && (
                  <p className="mt-4 text-sm text-ink-2">
                    No LeetCode account?{" "}
                    <Link className="link" href={userPath(latest.slug, hero.username)}>Open a real case</Link> or{" "}
                    <Link className="link" href={`/contest/${latest.slug}`}>browse {contestLabel(latest.slug)}</Link>.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Live specimen */}
          {heroAnalysis && heroAnalysis !== "no_user" && hero && latest && (
            <figure className="rise relative" style={{ animationDelay: "200ms" }}>
              <div className="panel rotate-[0.6deg] p-3">
                <div className="flex items-center justify-between px-1 pb-2 font-mono text-xs">
                  <span className="flex items-center gap-2 font-bold">
                    <span className="beat inline-block text-signal">♥</span> SPECIMEN · {hero.username}
                  </span>
                  <span className="text-ink-3">{shortContest(latest.slug)}</span>
                </div>
                <FlightPath
                  height={290}
                  ariaLabel={`${hero.username}'s rank through ${contestLabel(latest.slug)}`}
                  series={[
                    {
                      key: "you",
                      label: hero.username,
                      color: "var(--you)",
                      data: heroAnalysis.trajectory,
                      events: heroAnalysis.events.map((e) => ({ minute: e.minute, label: `Q${e.questionIndex + 1}` })),
                    },
                  ]}
                />
                <figcaption className="px-1 pt-3 text-sm text-ink-2">
                  <b className="text-ink">{hero.title}.</b> {hero.hook}
                </figcaption>
              </div>
              {hero.key === "clutch" && (
                <Stamp rotate={12} delay={1400} className="absolute -right-2 -top-6 text-lg sm:-right-6">Revived</Stamp>
              )}
              {flatline > 30 && (
                <Link
                  href={userPath(latest.slug, hero.username)}
                  className="hand absolute -bottom-11 left-6 -rotate-2 whitespace-nowrap text-2xl hover:underline sm:left-14"
                >
                  ↑ flat for {flatline} minutes, then <i>this</i>.
                </Link>
              )}
            </figure>
          )}
        </div>

        {/* Intake ledger */}
        {contests.length > 0 && (
          <dl className="mt-24 grid grid-cols-2 gap-[2px] overflow-hidden rounded border-2 border-ink bg-ink sm:grid-cols-4">
            {[
              ["Contestants examined", fmtInt(totalPeople)],
              ["Contests on file", fmtInt(contests.length)],
              ["Accepted solutions", fmtInt(totalAccepted)],
              ["Rank accuracy", "Exact"],
            ].map(([k, v]) => (
              <div key={k} className="bg-surface px-4 py-4">
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-1 text-3xl font-black tracking-tight tnum">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* ── Case files ───────────────────────────────────────────────── */}
      {picks.length > 0 && latest && (
        <section id="cases" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-28 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">On the slab · {contestLabel(latest.slug)}</p>
              <h2 className="display mt-3 text-4xl sm:text-5xl">Five open cases.</h2>
              <p className="hand mt-1 -rotate-1 text-2xl">real people, real leaderboards, no names changed</p>
            </div>
            <Link href={`/contest/${latest.slug}`} className="btn btn-ghost self-start sm:self-auto">
              All {fmtInt(latest.totalParticipants)} bodies →
            </Link>
          </div>
          <div className="mt-10 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
            {picks.map((p, i) => (
              <CaseFileCard key={p.key} pick={p} slug={latest.slug} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* ── Filing cabinet ───────────────────────────────────────────── */}
      <section id="contests" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-28 sm:px-6">
        <p className="eyebrow">The filing cabinet</p>
        <h2 className="display mt-3 text-4xl sm:text-5xl">Contests on file.</h2>
        {contests.length === 0 ? (
          <p className="mt-6 text-ink-2">
            The cabinet is empty. Run <code className="font-mono font-bold text-ink">npm run index -- --latest 3</code>.
          </p>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {contests.map((c) => {
              const n = c.totalParticipants;
              return (
                <Link key={c.slug} href={`/contest/${c.slug}`} className="panel group flex flex-col p-5 transition-transform hover:-translate-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-ink-3">{shortContest(c.slug)} · {fmtDate(c.startTime)}</p>
                      <p className="display mt-2 text-2xl">{c.title}</p>
                    </div>
                    <span className="rounded-sm border-2 border-ink bg-manila px-2 py-1 font-mono text-[11px] font-bold">
                      {fmtInt(n)}
                    </span>
                  </div>
                  <p className="eyebrow mt-5">Survival rate by problem</p>
                  <div className="mt-2 flex flex-col gap-2">
                    {c.questions.map((q, i) => {
                      const rate = (c.solveCounts[i] / n) * 100;
                      return (
                        <div key={q.questionId} className="grid grid-cols-[26px_1fr_48px] items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink-2">Q{i + 1}</span>
                          <span className="h-3 overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface">
                            <span className="block h-full bg-field" style={{ width: `${Math.max(1, rate)}%` }} />
                          </span>
                          <span className="text-right font-mono text-xs font-bold tnum">{rate.toFixed(1)}%</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-5 border-t-2 border-dashed border-line pt-3 text-sm text-ink-2">
                    <b className="text-ink">{fmtInt(c.akCount)}</b> survived all {c.questions.length} problems.
                    <span className="float-right font-mono font-bold text-ink group-hover:text-you">open →</span>
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Table of contents ───────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="eyebrow">What you get</p>
            <h2 className="display mt-3 text-4xl sm:text-5xl">The autopsy, in six parts.</h2>
            <p className="mt-4 max-w-md text-ink-2">
              Every number is re-derived from the raw leaderboard using the exact rule LeetCode ranks by. Plus side-by-side
              autopsies of any two contestants and their full medical (rating) history.
            </p>
            <Link href="/how-it-works" className="btn btn-ghost mt-6">Read the methodology</Link>
          </div>
          <div className="panel p-6 font-mono text-[15px]">
            <p className="mb-4 border-b-2 border-ink pb-2 text-sm font-bold uppercase tracking-wider">Contents</p>
            <ol>
            {CONTENTS.map(([t, d], i) => (
              <li key={t} className="py-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-signal">{i + 1}.</span>
                  <span className="font-bold">{t}</span>
                  <span className="mx-1 flex-1 translate-y-[-3px] border-b-2 border-dotted border-ink/30" />
                  <span className="text-ink-3">p.{i * 2 + 1}</span>
                </div>
                <p className="pl-6 font-sans text-sm text-ink-2">{d}</p>
              </li>
            ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

