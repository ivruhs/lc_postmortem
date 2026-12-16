import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadAnalysis, loadDataset } from "@/lib/data";
import type { ContestAnalysis } from "@/lib/compute";
import { fmtClock, fmtDeltaMin, fmtInt, fmtPct, userPath } from "@/lib/format";
import Section from "@/components/ui/Section";
import FlightPath from "@/components/charts/FlightPath";
import Stamp from "@/components/ui/Stamp";
import SolveRidgeline from "@/components/charts/SolveRidgeline";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ user1?: string | string[]; user2?: string | string[] }>;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { user1, user2 } = await searchParams;
  const f = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "?";
  // One page per pair of contestants is an endless URL space: keep it out of indexes.
  return { title: `${f(user1)} vs ${f(user2)} · ${slug}`, robots: { index: false, follow: false } };
}

function verdict(a: ContestAnalysis, b: ContestAnalysis): string {
  const [w, l] = a.me.rank < b.me.rank ? [a, b] : [b, a];
  const gap = l.me.rank - w.me.rank;
  if (w.me.score !== l.me.score) {
    const only = w.results.filter((r) => r.solved && !l.results[r.index].solved).map((r) => `Q${r.index + 1}`);
    return `${w.me.username} finished ${fmtInt(gap)} places ahead. It was decided by score: ${only.length ? `${only.join(" and ")}, which only ${w.me.username} solved` : `${w.me.score} points to ${l.me.score}`}.`;
  }
  if (w.me.score === 0) {
    return `Neither scored a single point. LeetCode orders zero-point contestants arbitrarily, so ${w.me.username}'s ${fmtInt(gap)}-place lead means nothing.`;
  }
  const diff = (l.me.finishSeconds ?? 0) - (w.me.finishSeconds ?? 0);
  const extra = l.me.fails - w.me.fails;
  const base = `Same score, so the clock decided it: ${w.me.username} finished ${fmtClock(diff)} earlier and ${fmtInt(gap)} place${gap === 1 ? "" : "s"} ahead`;
  if (extra > 0 && extra * 300 > diff) {
    return `${base}. ${l.me.username}'s ${extra} extra wrong attempt${extra > 1 ? "s" : ""} (+${extra * 5} min) flipped it — without ${extra > 1 ? "them" : "it"}, ${l.me.username} wins.`;
  }
  if (extra > 0) return `${base}, ${extra * 5} minutes of that gap from extra wrong attempts.`;
  return `${base}.`;
}

export default async function ComparePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  // A repeated key (?user1=a&user1=b) arrives as an array — take the first.
  const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v)?.trim();
  const u1 = first(sp.user1);
  const u2 = first(sp.user2);
  if (!u1 || !u2) redirect(`/contest/${slug}`);
  if (u1.toLowerCase() === u2.toLowerCase()) redirect(userPath(slug, u1));

  const ds = await loadDataset(slug);
  if (!ds) notFound();
  const [a, b] = await Promise.all([loadAnalysis(slug, u1), loadAnalysis(slug, u2)]);

  const missing = [a === "no_user" ? u1 : null, b === "no_user" ? u2 : null].filter(Boolean);
  if (missing.length || !a || !b || a === "no_user" || b === "no_user") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 sm:px-6">
        <Stamp rotate={-6} delay={100} className="text-lg sm:text-2xl">No body found</Stamp>
        <h1 className="display mt-8 text-4xl">
          {missing.map((m) => <span key={m} className="normal-case">{m} </span>)}
          {missing.length > 1 ? "aren't" : "isn't"} on the {ds.contestInfo.title} leaderboard.
        </h1>
        <p className="mt-4 text-lg text-ink-2">Use the handle from the profile URL (leetcode.com/u/<b className="text-ink">handle</b>).</p>
        <Link href={userPath(slug, a && a !== "no_user" ? u1 : u2)} className="btn btn-ghost mt-8">← Back to the report</Link>
      </div>
    );
  }

  const stats = a.stats;
  const both = [
    { x: a, color: "var(--you)", tone: "bg-you" },
    { x: b, color: "var(--rival)", tone: "bg-rival" },
  ];
  const firstAc = (x: ContestAnalysis) => Math.min(...x.results.filter((r) => r.solved).map((r) => r.rawTime!), Infinity);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <nav className="flex flex-wrap gap-2 pt-6 font-mono text-xs font-bold text-ink-3" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">Morgue</Link>
        <span>/</span>
        <Link href={`/contest/${slug}`} className="hover:text-ink">{stats.info.title}</Link>
        <span>/</span>
        <span className="text-ink">Joint autopsy</span>
      </nav>

      <header className="rise mt-8">
        <p className="eyebrow">Joint autopsy · {stats.info.title}</p>
        <h1 className="display mt-4 text-4xl sm:text-6xl">Who survived longer?</h1>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto_1fr] md:items-center">
          {both.map(({ x, tone }, i) => (
            <div
              key={x.me.username}
              className={`panel relative p-6 ${i === 1 ? "md:order-3 md:rotate-[1deg] md:text-right" : "md:-rotate-[1deg]"}`}
            >
              <span className={`absolute inset-x-0 top-0 h-2 ${tone}`} />
              <p className="eyebrow mt-1">Subject {i === 0 ? "A" : "B"}</p>
              <Link href={userPath(slug, x.me.username)} className="mt-1 block truncate font-mono text-xl font-bold text-ink hover:underline">
                {x.me.username}
              </Link>
              <p className="mt-2 text-6xl font-black tracking-tight tnum">#{fmtInt(x.me.rank)}</p>
              <p className="mt-1 font-mono text-sm text-ink-3">top {fmtPct(x.me.topPercent)}%</p>
              <dl className={`mt-5 flex gap-6 font-mono text-sm font-bold tnum ${i === 1 ? "md:justify-end" : ""}`}>
                <div><dt className="eyebrow">Score</dt><dd>{x.me.score}</dd></div>
                <div><dt className="eyebrow">T.o.D.</dt><dd>{fmtClock(x.me.finishSeconds)}</dd></div>
                <div><dt className="eyebrow">WA</dt><dd>{x.me.fails}</dd></div>
              </dl>
            </div>
          ))}
          <div className="flex items-center justify-center md:order-2">
            <span className="display flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-ink bg-highlight text-2xl">vs</span>
          </div>
        </div>
        <div className="panel taped mt-12 p-6">
          <p className="font-mono text-sm font-bold uppercase tracking-wider text-signal">Coroner&apos;s verdict</p>
          <p className="mt-2 max-w-4xl text-xl font-semibold leading-snug text-ink sm:text-2xl">{verdict(a, b)}</p>
        </div>
      </header>

      <div className="mt-24 flex flex-col gap-24">
        <Section n="1" title="Vital signs" aside="two patients, one monitor" kicker="Both ranks, minute by minute. Solve events are marked.">
          <div className="panel p-2 sm:p-3">
            <FlightPath
              ariaLabel={`Rank of ${a.me.username} and ${b.me.username} by minute`}
              series={both.map(({ x, color }) => ({
                key: x.me.username,
                label: x.me.username,
                color,
                data: x.trajectory,
                events: x.events.map((e) => ({ minute: e.minute, label: `Q${e.questionIndex + 1}` })),
              }))}
            />
            <div className="flex gap-5 px-2 pb-1 pt-3 font-mono text-xs font-bold text-ink-2">
              {both.map(({ x, tone }) => (
                <span key={x.me.username} className="flex items-center gap-2"><span className={`h-1 w-5 ${tone}`} />{x.me.username}</span>
              ))}
            </div>
          </div>
        </Section>

        <Section n="2" title="The evidence" kicker="Problem by problem. Effective time = accepted + 5 min per wrong answer.">
          <div className="panel mb-6 p-4 sm:p-6">
            <SolveRidgeline
              problems={stats.problems}
              binSeconds={stats.binSeconds}
              duration={stats.info.duration || 5400}
              marks={both.flatMap(({ x, color }) =>
                x.results.filter((r) => r.solved).map((r) => ({ questionIndex: r.index, seconds: r.rawTime!, color, label: x.me.username })),
              )}
            />
          </div>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-b-2 border-ink text-left">
                <tr className="eyebrow">
                  <th className="px-4 py-3 font-normal">Problem</th>
                  <th className="px-4 py-3 text-right font-normal"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-you" />{a.me.username}</th>
                  <th className="px-4 py-3 text-right font-normal"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-rival" />{b.me.username}</th>
                  <th className="px-4 py-3 text-right font-normal">Edge</th>
                </tr>
              </thead>
              <tbody className="font-mono tnum">
                {stats.problems.map((p) => {
                  const ra = a.results[p.index];
                  const rb = b.results[p.index];
                  let edge = "—";
                  if (ra.solved && rb.solved) {
                    const d = rb.effectiveTime! - ra.effectiveTime!;
                    edge = d === 0 ? "tie" : `${d > 0 ? a.me.username : b.me.username} by ${fmtDeltaMin(Math.abs(d)).slice(1)}`;
                  } else if (ra.solved !== rb.solved) edge = `only ${ra.solved ? a.me.username : b.me.username}`;
                  const cell = (r: typeof ra) =>
                    r.solved ? (
                      <>
                        {fmtClock(r.effectiveTime)}
                        {r.fails > 0 && <span className="ml-1.5 text-xs text-warn">{r.fails}WA</span>}
                      </>
                    ) : (
                      <span className="text-ink-3">unsolved</span>
                    );
                  return (
                    <tr key={p.questionId} className="border-t-2 border-dashed border-line">
                      <td className="px-4 py-3 font-sans">
                        <span className="mr-2 font-mono font-bold text-signal">Q{p.index + 1}</span>
                        {p.title}
                      </td>
                      <td className="px-4 py-3 text-right">{cell(ra)}</td>
                      <td className="px-4 py-3 text-right">{cell(rb)}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-right text-xs text-ink-2">{edge}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section n="3" title="Tale of the tape">
          <div className="grid gap-[2px] overflow-hidden rounded border-2 border-ink bg-ink sm:grid-cols-3">
            {[
              {
                k: "First blood",
                v: (() => {
                  const fa = firstAc(a);
                  const fb = firstAc(b);
                  if (!Number.isFinite(fa) && !Number.isFinite(fb)) return "Nobody scored";
                  const w = fa <= fb ? a : b;
                  return `${w.me.username} at ${fmtClock(Math.min(fa, fb))}`;
                })(),
              },
              {
                k: "Penalty minutes",
                v: `${a.me.fails * 5} vs ${b.me.fails * 5}`,
              },
              {
                k: "Cohort pace",
                v: `${a.me.score ? Math.floor(a.cohort.fasterThanPct) + "%" : "—"} vs ${b.me.score ? Math.floor(b.cohort.fasterThanPct) + "%" : "—"}`,
              },
            ].map((s) => (
              <div key={s.k} className="bg-surface p-5">
                <p className="eyebrow">{s.k}</p>
                <p className="mt-2 truncate font-mono text-lg font-bold text-ink">{s.v}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 font-mono text-sm text-ink-2">
            <Link className="link" rel="nofollow" href={`/contest/${slug}/compare?user1=${encodeURIComponent(b.me.username)}&user2=${encodeURIComponent(a.me.username)}`}>
              Swap sides
            </Link>{" "}
            · <Link className="link" href={userPath(slug, a.me.username)}>{a.me.username}&apos;s report</Link>{" "}
            · <Link className="link" href={userPath(slug, b.me.username)}>{b.me.username}&apos;s report</Link>
          </p>
        </Section>
      </div>
    </div>
  );
}
