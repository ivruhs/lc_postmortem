import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAnalysis, loadDataset } from "@/lib/data";
import { computeShowcase, searchParticipants } from "@/lib/showcase";
import { causeOfDeath, contestLabel, fmtClock, fmtDate, fmtInt, fmtPct, gradeFor, safeDecode, shortContest, userPath } from "@/lib/format";
import Section from "@/components/ui/Section";
import Stat, { StatGrid } from "@/components/ui/Stat";
import FlightPath from "@/components/charts/FlightPath";
import SolveRidgeline from "@/components/charts/SolveRidgeline";
import ScoreHistogram from "@/components/charts/ScoreHistogram";
import EventLog from "@/components/report/EventLog";
import RootCauses from "@/components/report/RootCauses";
import ProblemTable from "@/components/report/ProblemTable";
import CohortPanel from "@/components/report/CohortPanel";
import WhatIf from "@/components/report/WhatIf";
import RatingStat from "@/components/report/RatingStat";
import Debrief from "@/components/report/Debrief";
import ShareActions from "@/components/report/ShareActions";
import ToeTag from "@/components/ui/ToeTag";
import Stamp from "@/components/ui/Stamp";

interface Props {
  params: Promise<{ slug: string; username: string }>;
}

// Rendered on first visit, then served from the CDN cache. A report only changes
// when a new deployment ships new data (which starts a fresh cache), so repeat
// visits — people sharing a link, crawlers, unfurl bots — cost no function time.
// The rating Δ is fetched client-side, so it stays live inside a cached page.
export const revalidate = 86400;
export async function generateStaticParams(): Promise<{ slug: string; username: string }[]> {
  return []; // ~100k reports: none at build time, each one on first request
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, username } = await params;
  const user = safeDecode(username);
  const a = await loadAnalysis(slug, user);
  if (!a || a === "no_user") return { title: "Report not found" };
  const title = `${a.me.username} · ${a.stats.info.title}`;
  const description = `Rank #${fmtInt(a.me.rank)} of ${fmtInt(a.stats.totalParticipants)} (top ${fmtPct(a.me.topPercent)}%). Cause of death, vital signs, and whether the rank could have been revived.`;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default async function ReportPage({ params }: Props) {
  const { slug, username: raw } = await params;
  const username = safeDecode(raw);
  const a = await loadAnalysis(slug, username);
  if (!a) notFound();
  if (a === "no_user") return <NoSuchUser slug={slug} username={username} />;

  const { me, stats } = a;
  const grade = gradeFor(me.topPercent);
  const duration = stats.info.duration || 5400;
  const SECTIONS = ["Vital signs", "Cause of death", "Resuscitation", "Evidence", "Witnesses", "Coroner's notes"];

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <nav className="flex flex-wrap items-center gap-2 pt-6 font-mono text-xs font-bold text-ink-3" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">Morgue</Link>
        <span>/</span>
        <Link href={`/contest/${slug}`} className="hover:text-ink">{stats.info.title}</Link>
        <span>/</span>
        <span className="text-ink">{me.username}</span>
      </nav>

      {/* ── Header ───────────────────────────────────────────────── */}
      <header className="mt-8 grid items-start gap-12 lg:grid-cols-[1fr_auto]">
        <div className="rise min-w-0">
          <p className="eyebrow">
            Autopsy report · {stats.info.title} · {fmtDate(stats.info.startTime)}
          </p>
          <p className="mt-5 font-mono text-sm font-bold uppercase tracking-wider text-signal">Cause of death:</p>
          <h1 className="display mt-2 break-words text-[2.6rem] sm:text-6xl">{causeOfDeath(a)}</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">
            <b className="font-mono text-ink">{me.username}</b> finished{" "}
            <span className="hl font-bold text-ink">#{fmtInt(me.rank)} of {fmtInt(stats.totalParticipants)}</span>, top{" "}
            {fmtPct(me.topPercent)}%. Below: the full examination, minute by minute.
          </p>
        </div>
        <div className="flex justify-center pt-10 lg:justify-end lg:pt-6">
          <ToeTag
            rows={[
              ["Name", me.username],
              ["Contest", shortContest(slug)],
              ["Rank", `#${fmtInt(me.rank)}`],
              ["T.o.D.", fmtClock(me.finishSeconds)],
              ["Score", `${me.score} / ${me.maxScore}`],
            ]}
          >
            <Stamp rotate={-14} delay={650} className="absolute -bottom-7 right-1 text-2xl sm:-right-3 sm:text-3xl" label={`Grade ${grade.letter}, ${grade.label}`}>
              {grade.letter}
              <span className="mt-1 font-mono text-[9px] tracking-widest">{grade.label}</span>
            </Stamp>
          </ToeTag>
        </div>
      </header>

      <div className="mt-12">
        <StatGrid cols={6}>
          <Stat label="Global rank" value={`#${fmtInt(me.rank)}`} sub={`of ${fmtInt(stats.totalParticipants)}`} />
          <Stat label="Score" value={`${me.score}/${me.maxScore}`} sub={`${me.solved} of ${stats.problems.length} solved`} />
          <Stat label="Time of death" value={fmtClock(me.finishSeconds)} sub={me.fails ? "incl. WA penalty" : "no penalty"} />
          <Stat label="Wrong answers" value={me.fails} sub={me.fails ? `+${me.fails * 5} min` : "clean run"} tone={me.fails ? "bad" : undefined} />
          {me.score > 0 ? (
            <Stat label="Lineup pace" value={`${Math.floor(a.cohort.fasterThanPct)}%`} sub={`faster than score-${me.score} peers`} />
          ) : (
            <Stat label="Lineup pace" value="—" sub="no points, no clock" />
          )}
          <RatingStat slug={slug} username={me.username} />
        </StatGrid>
      </div>

      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-1.5" aria-label="Report sections">
          {SECTIONS.map((s, i) => (
            <a
              key={s}
              href={`#s${i + 1}`}
              className="rounded-t-md border-2 border-b-0 border-ink/70 bg-manila px-2.5 pb-1 pt-1.5 font-mono text-xs font-bold text-ink transition-transform hover:-translate-y-0.5"
            >
              <span className="text-signal">{i + 1}</span> {s}
            </a>
          ))}
          <Link
            href={`/user/${encodeURIComponent(me.username)}/history`}
            rel="nofollow"
            prefetch={false}
            className="rounded-t-md border-2 border-b-0 border-ink/70 bg-surface px-2.5 pb-1 pt-1.5 font-mono text-xs font-bold text-ink transition-transform hover:-translate-y-0.5"
          >
            Medical history →
          </Link>
        </nav>
        <ShareActions slug={slug} username={me.username} />
      </div>

      <div className="mt-16 flex flex-col gap-24">
        <Section
          id="s1"
          n="1"
          title="Vital signs"
          aside="watch it flatline →"
          kicker="Rank at every minute of the contest, re-derived from the complete leaderboard with LeetCode's own tie-breaking rules. Higher is better."
        >
          {me.score > 0 ? (
            <div className="flex flex-col gap-6">
              <div className="panel p-2 sm:p-3">
                <FlightPath
                  ariaLabel={`Rank of ${me.username} by minute`}
                  series={[
                    {
                      key: "you",
                      label: me.username,
                      color: "var(--you)",
                      data: a.trajectory,
                      events: a.events.map((e) => ({ minute: e.minute, label: `Q${e.questionIndex + 1}` })),
                    },
                  ]}
                />
              </div>
              <EventLog a={a} />
            </div>
          ) : (
            <div className="panel p-6 text-ink-2">No accepted submissions — the monitor never registered a pulse.</div>
          )}
        </Section>

        <Section id="s2" n="2" title="Cause of death" kicker="Every fixable injury, ranked by exactly how many places it cost.">
          <RootCauses a={a} />
        </Section>

        <Section
          id="s3"
          n="3"
          title="Resuscitation"
          aside="could they be saved?"
          kicker="Try alternate histories. Each one is ranked exactly against the real leaderboard, live in your browser."
        >
          <WhatIf a={a} />
        </Section>

        <Section id="s4" n="4" title="The evidence" kicker="When the whole field got each problem accepted (2-minute bins), and where this subject did.">
          <div className="flex flex-col gap-6">
            <div className="panel p-4 sm:p-6">
              <SolveRidgeline
                problems={stats.problems}
                binSeconds={stats.binSeconds}
                duration={duration}
                marks={a.results
                  .filter((r) => r.solved)
                  .map((r) => ({ questionIndex: r.index, seconds: r.rawTime!, color: "var(--you)", label: "Subject" }))}
              />
              <p className="mt-4 flex flex-wrap items-center gap-4 font-mono text-xs text-ink-2">
                <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm bg-field/60" />everyone&apos;s accepted submissions</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-you" />this subject</span>
              </p>
            </div>
            <ProblemTable a={a} />
            <p className="font-mono text-xs text-ink-3">* Effective time = accepted time + 5 min per wrong answer — the clock LeetCode ranks on.</p>
          </div>
        </Section>

        <Section id="s5" n="5" title="Witnesses" kicker="Ranking happens in two steps: score first, then the clock within each score.">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="panel min-w-0 p-4 sm:p-6">
              <p className="eyebrow mb-2">Final scores · all {fmtInt(stats.totalParticipants)} contestants</p>
              <ScoreHistogram data={stats.scoreDistribution} total={stats.totalParticipants} highlight={me.score} height={300} />
            </div>
            <CohortPanel a={a} slug={slug} />
          </div>
        </Section>

        <Section id="s6" n="6" title="Coroner's notes">
          <Debrief insights={a.insights} weaknessTags={a.weaknessTags} />
        </Section>
      </div>
    </article>
  );
}

async function NoSuchUser({ slug, username }: { slug: string; username: string }) {
  const ds = await loadDataset(slug);
  const similar = ds ? searchParticipants(ds, username.slice(0, 4), 6) : [];
  const picks = ds ? computeShowcase(ds).slice(0, 3) : [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <Stamp rotate={-6} delay={100} className="text-lg sm:text-2xl">No body found</Stamp>
      <h1 className="display mt-8 text-4xl sm:text-5xl">
        <span className="normal-case">{username}</span> isn&apos;t in the {contestLabel(slug)} morgue.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-ink-2">
        We match the handle from the profile URL (leetcode.com/u/<b className="text-ink">handle</b>), not the display name. People who
        registered but never submitted aren&apos;t on LeetCode&apos;s leaderboard at all.
      </p>
      {similar.length > 0 && (
        <>
          <p className="hand mt-10 text-3xl">did you mean…</p>
          <ul className="mt-3 flex flex-wrap gap-3">
            {similar.map((s) => (
              <li key={s.username}>
                <Link href={userPath(slug, s.username)} className="btn btn-ghost">
                  {s.username} <span className="text-ink-3">#{fmtInt(s.rank)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {picks.length > 0 && (
        <>
          <p className="eyebrow mt-12">Or open a case file</p>
          <ul className="mt-3 flex flex-col gap-2">
            {picks.map((p) => (
              <li key={p.username}>
                <Link href={userPath(slug, p.username)} className="link">
                  {p.title}: <span className="font-mono">{p.username}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href={`/contest/${slug}`} className="btn btn-primary mt-12">Browse {contestLabel(slug)} →</Link>
    </div>
  );
}
