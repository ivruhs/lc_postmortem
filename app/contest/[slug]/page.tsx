import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listContests } from "@/lib/storage";
import { loadDataset, loadStats } from "@/lib/data";
import { computeShowcase } from "@/lib/showcase";
import { relFinish } from "@/lib/compute";
import { fmtClock, fmtDate, fmtInt, userPath } from "@/lib/format";
import Section from "@/components/ui/Section";
import Stat, { StatGrid } from "@/components/ui/Stat";
import AnalyzeForm from "@/components/AnalyzeForm";
import CaseFileCard from "@/components/CaseFileCard";
import SolveRidgeline from "@/components/charts/SolveRidgeline";
import ScoreHistogram from "@/components/charts/ScoreHistogram";

interface Props {
  params: Promise<{ slug: string }>;
}

// Contests on file are prerendered at build time and served from the CDN.
// A contest added later (Redis) renders on its first visit and is cached too.
export const revalidate = 86400;
export async function generateStaticParams() {
  return (await listContests()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const stats = await loadStats(slug);
  if (!stats) return { title: "Contest not found" };
  return {
    title: stats.info.title,
    description: `${fmtInt(stats.totalParticipants)} contestants, ${fmtInt(stats.akCount)} full solves. Solve-time distributions, score breakdown and a post-mortem for every participant.`,
  };
}

export default async function ContestPage({ params }: Props) {
  const { slug } = await params;

  const [ds, stats] = await Promise.all([loadDataset(slug), loadStats(slug)]);
  if (!ds || !stats) notFound();

  const contests = await listContests();
  const picks = computeShowcase(ds);
  const start = stats.info.startTime;
  const top = [...ds.participants].sort((a, b) => a.rank - b.rank).slice(0, 20);
  const duration = stats.info.duration || 5400;
  const sep = stats.problems.find((p) => p.isRankSeparator);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <nav className="flex gap-2 pt-6 font-mono text-xs font-bold text-ink-3" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">Morgue</Link>
        <span>/</span>
        <span className="text-ink">{stats.info.title}</span>
      </nav>

      <header className="rise mt-8">
        <p className="eyebrow">Contest file · {fmtDate(start)} · {Math.round(duration / 60)} minutes</p>
        <h1 className="display mt-4 text-5xl sm:text-7xl">{stats.info.title}</h1>
        <p className="mt-5 max-w-3xl text-xl leading-relaxed text-ink-2">
          {fmtInt(stats.totalParticipants)} entered. <span className="hl text-ink">{fmtInt(stats.akCount)} survived all {stats.problems.length} problems.</span>
          {sep && (
            <>
              {" "}Q{sep.index + 1} was the killer — only {sep.solveRate.toFixed(1)}% made it through.
            </>
          )}
        </p>
        <div className="mt-9">
          <StatGrid cols={5}>
            <Stat label="Admitted" value={fmtInt(stats.totalParticipants)} />
            <Stat label="Survived" value={fmtInt(stats.akCount)} sub={`${((stats.akCount / stats.totalParticipants) * 100).toFixed(2)}% solved all`} tone="good" />
            <Stat label="Median score" value={stats.medianScore} sub={`of ${stats.problems.reduce((s, p) => s + p.credit, 0)} possible`} />
            <Stat label="Dead on arrival" value={fmtInt(stats.zeroCount)} sub={`${((stats.zeroCount / stats.totalParticipants) * 100).toFixed(0)}% scored zero`} tone="bad" />
            <Stat label="Fastest survivor" value={fmtClock(top[0] ? relFinish(top[0], start) : null)} sub={top[0]?.username} />
          </StatGrid>
        </div>
        <div className="panel taped mt-10 p-5 sm:p-6">
          <div className="mb-4 flex items-baseline justify-between border-b-2 border-ink pb-2">
            <p className="font-mono text-sm font-bold uppercase tracking-wider">Request an autopsy</p>
            <p className="font-mono text-[11px] text-ink-3">FORM PM-01</p>
          </div>
          <AnalyzeForm contests={contests} defaultSlug={slug} />
          <p className="mt-4 text-sm text-ink-2">
            Or{" "}
            <Link href={`/contest/${slug}/random`} prefetch={false} rel="nofollow" className="link">
              pull a random body from the drawer
            </Link>{" "}
            — every one of the {fmtInt(stats.totalParticipants)} has a full report.
          </p>
        </div>
      </header>

      <div className="mt-24 flex flex-col gap-24">
        <Section n="1" title="Open cases" aside="pick one" kicker="Real contestants whose reports tell a story.">
          <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
            {picks.map((p, i) => (
              <CaseFileCard key={p.key} pick={p} slug={slug} index={i} />
            ))}
          </div>
        </Section>

        <Section n="2" title="The killers" kicker="Each problem, and when the field got it accepted (2-minute bins). Taller = more people solved it then.">
          <div className="panel p-4 sm:p-6">
            <SolveRidgeline problems={stats.problems} binSeconds={stats.binSeconds} duration={duration} />
          </div>
          <div className="panel mt-6 overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="border-b-2 border-ink text-left">
                <tr className="eyebrow">
                  <th className="px-4 py-3 font-normal">Problem</th>
                  <th className="px-4 py-3 text-right font-normal">Solved by</th>
                  <th className="px-4 py-3 text-right font-normal">p25 · median · p75</th>
                  <th className="px-4 py-3 font-normal">First accepted</th>
                </tr>
              </thead>
              <tbody className="tnum">
                {stats.problems.map((p) => (
                  <tr key={p.questionId} className="border-t-2 border-dashed border-line">
                    <td className="px-4 py-3">
                      <a href={`https://leetcode.com/problems/${p.titleSlug}/`} target="_blank" rel="noreferrer" className="hover:underline">
                        <span className="mr-2 font-mono text-ink-3">Q{p.index + 1}</span>
                        {p.title}
                      </a>
                      <p className="mt-0.5 text-xs text-ink-3">
                        {[p.difficulty, `${p.credit} pts`, ...p.tags.slice(0, 3)].join(" · ")}
                        {p.isRankSeparator && <span className="ml-2 font-mono font-bold text-signal">★ the killer</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {fmtInt(p.solvers)} <span className="text-ink-3">({p.solveRate.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-ink-2">
                      {fmtClock(p.p25)} · <span className="text-ink">{fmtClock(p.median)}</span> · {fmtClock(p.p75)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {p.fastest ? (
                        <Link href={userPath(slug, p.fastest.username)} className="hover:underline">
                          {fmtClock(p.fastest.seconds)} <span className="text-ink-3">by</span> {p.fastest.username}
                        </Link>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-mono text-xs text-ink-3">Quantiles use effective time (accepted + 5 min per wrong answer).</p>
        </Section>

        <div className="grid gap-24 lg:grid-cols-2 lg:gap-8">
          <Section n="3" title="Where they fell">
            <div className="panel p-4 sm:p-6">
              <ScoreHistogram data={stats.scoreDistribution} total={stats.totalParticipants} height={300} />
            </div>
          </Section>
          <Section n="4" title="Survivors">
            <ol className="panel overflow-hidden">
              {top.map((p) => (
                <li key={p.username} className="border-t-2 border-dashed border-line first:border-t-0">
                  <Link href={userPath(slug, p.username)} className="grid grid-cols-[48px_1fr_auto] items-center gap-3 px-4 py-2 font-mono text-sm hover:bg-highlight/50">
                    <span className="font-bold text-ink-3 tnum">#{p.rank}</span>
                    <span className="truncate font-bold text-ink">{p.username}</span>
                    <span className="font-mono text-xs text-ink-3 tnum">{p.score} pts · {fmtClock(relFinish(p, start))}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </div>
  );
}
