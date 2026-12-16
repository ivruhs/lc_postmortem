import type { Metadata } from "next";
import Link from "next/link";
import { getUserHistory } from "@/lib/history";
import { listContests } from "@/lib/storage";
import { fmtDate, fmtInt, safeDecode, userPath } from "@/lib/format";
import Section from "@/components/ui/Section";
import Stat, { StatGrid } from "@/components/ui/Stat";
import RatingChart from "@/components/charts/RatingChart";
import Stamp from "@/components/ui/Stamp";

// LeetCode data is cached for 30 min in lib/history; the page itself renders on demand.
export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  // Rendered live from LeetCode's API on every visit — not for crawlers.
  return { title: `${safeDecode(username)} · rating history`, robots: { index: false, follow: false } };
}

export default async function HistoryPage({ params }: Props) {
  const username = safeDecode((await params).username);
  const [h, contests] = await Promise.all([getUserHistory(username), listContests()]);
  const indexed = new Set(contests.map((c) => c.slug));

  if (h === null || h === "not_found" || h.entries.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 sm:px-6">
        <p className="eyebrow">Medical history</p>
        <h1 className="display mt-4 text-4xl">
          {h === null
            ? "LeetCode didn't answer."
            : h === "not_found"
              ? <>No LeetCode user called <span className="normal-case">{username}</span>.</>
              : <><span className="normal-case">{username}</span> hasn&apos;t entered a rated contest yet.</>}
        </h1>
        <p className="mt-4 text-ink-2">
          {h === null ? "Their API may be rate-limiting us. Try again in a minute." : "Check the handle in the profile URL (leetcode.com/u/handle)."}
        </p>
        <Link href="/" className="btn btn-ghost mt-8">← Home</Link>
      </div>
    );
  }

  const recent = [...h.entries].reverse();
  let streak = 0;
  const up = (recent[0].delta ?? 0) >= 0;
  for (const e of recent) {
    if (e.delta === null || (e.delta >= 0) !== up) break;
    streak++;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="rise pt-10">
        <p className="eyebrow">Medical history · patient file</p>
        <div className="mt-3 flex items-center gap-4">
          {h.avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={h.avatar} alt="" width={72} height={72} className="h-[72px] w-[72px] -rotate-3 border-[5px] border-b-[14px] border-surface object-cover shadow-[0_10px_18px_-10px_rgba(0,0,0,.5)]" />
          )}
          <div className="min-w-0">
            <h1 className="display break-words text-4xl normal-case sm:text-5xl">{h.username}</h1>
            {h.realName && <p className="mt-1 text-ink-3">{h.realName}</p>}
          </div>
          {h.badge && (
            <Stamp rotate={-10} delay={500} className="ml-auto hidden text-lg sm:inline-flex">
              {h.badge}
            </Stamp>
          )}
        </div>
        <div className="mt-8">
          <StatGrid cols={6}>
            <Stat label="Rating" value={h.currentRating ?? "—"} sub={h.topPercentage ? `top ${h.topPercentage}% globally` : undefined} />
            <Stat label="Peak" value={h.peakRating ?? "—"} />
            <Stat label="Contests" value={h.totalContests} sub={`${h.fullSolves} full solves`} />
            <Stat
              label="Best jump"
              value={h.biggestJump !== null ? `${h.biggestJump >= 0 ? "+" : "−"}${Math.abs(h.biggestJump).toFixed(0)}` : "—"}
              tone={h.biggestJump !== null && h.biggestJump < 0 ? "bad" : "good"}
            />
            <Stat label="Avg rank" value={h.averageRank ? `#${fmtInt(h.averageRank)}` : "—"} sub="last 10 contests" />
            <Stat label="Streak" value={`${streak} ${up ? "▲" : "▼"}`} sub={up ? "consecutive gains" : "consecutive drops"} tone={up ? "good" : "bad"} />
          </StatGrid>
        </div>
      </header>

      <div className="mt-20 flex flex-col gap-24">
        <Section n="1" title="Pulse over time" aside="hover for details" kicker="Contest rating after every rated contest, as recorded by LeetCode.">
          <div className="panel px-2 pb-2 pt-4 sm:px-4">
            <RatingChart entries={h.entries} />
          </div>
        </Section>

        <Section n="2" title="Admissions" kicker="Contests marked ▸ have a full autopsy on file.">
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="border-b-2 border-ink text-left">
                <tr className="eyebrow">
                  <th className="px-4 py-3 font-normal">Contest</th>
                  <th className="px-4 py-3 text-right font-normal">Rank</th>
                  <th className="px-4 py-3 text-right font-normal">Solved</th>
                  <th className="px-4 py-3 text-right font-normal">Rating</th>
                  <th className="px-4 py-3 text-right font-normal">Δ</th>
                </tr>
              </thead>
              <tbody className="font-mono tnum">
                {recent.slice(0, 50).map((e) => (
                  <tr key={e.contestSlug} className="border-t-2 border-dashed border-line">
                    <td className="px-4 py-2.5 font-sans">
                      {indexed.has(e.contestSlug) ? (
                        <Link href={userPath(e.contestSlug, h.username)} className="text-ink hover:underline">
                          <span className="mr-1 text-signal">▸</span>{e.contestTitle}
                        </Link>
                      ) : (
                        <span className="text-ink-2">{e.contestTitle}</span>
                      )}
                      <span className="ml-2 font-mono text-xs text-ink-3">{fmtDate(e.startTime)}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">#{fmtInt(e.rank)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-2">{e.problemsSolved}/{e.totalProblems}</td>
                    <td className="px-4 py-2.5 text-right">{Math.round(e.rating)}</td>
                    <td className={`px-4 py-2.5 text-right ${e.delta === null ? "text-ink-3" : e.delta >= 0 ? "text-good" : "text-bad"}`}>
                      {e.delta === null ? "—" : `${e.delta >= 0 ? "+" : ""}${e.delta.toFixed(1)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </div>
  );
}
