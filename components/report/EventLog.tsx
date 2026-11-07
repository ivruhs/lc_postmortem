import type { ContestAnalysis } from "@/lib/compute";
import { fmtClock, fmtInt } from "@/lib/format";

/** The attending nurse's chart: every accepted submission, typed on a ruled card. */
export default function EventLog({ a }: { a: ContestAnalysis }) {
  const rows = a.events.map((ev) => {
    const r = a.results[ev.questionIndex];
    const before = ev.minute > 0 ? a.trajectory[ev.minute - 1] : null;
    return { ev, r, before };
  });
  const line = "grid h-9 grid-cols-[92px_1fr_150px_170px] items-end gap-3 whitespace-nowrap pb-1.5 pl-14 pr-4 [&>span]:truncate";
  return (
    <div className="panel overflow-x-auto">
      <div className="ruled min-w-[780px] pb-2 pt-1 font-mono text-[13.5px]">
        <p className={`${line} text-[11px] font-bold uppercase tracking-wider text-signal`}>
          <span>Clock</span>
          <span>Observation</span>
          <span>Penalty</span>
          <span className="text-right">Rank</span>
        </p>
        <p className={`${line} text-ink-3`}>
          <span>T+0:00</span>
          <span>Patient admitted. {fmtInt(a.stats.totalParticipants)} others in the ward.</span>
          <span>—</span>
          <span className="text-right">—</span>
        </p>
        {rows.map(({ ev, r, before }) => (
          <p key={ev.questionIndex} className={line}>
            <span className="text-ink-2 tnum">T+{fmtClock(r.rawTime)}</span>
            <span>
              <b className="text-good">ACCEPTED</b> Q{ev.questionIndex + 1}{" "}
              <span className="text-ink-3">+{a.stats.problems[ev.questionIndex].credit} pts</span>
            </span>
            <span className={r.fails ? "font-bold text-warn" : "text-ink-3"}>
              {r.fails ? `${r.fails} WA · +${r.fails * 5}:00` : "clean"}
            </span>
            <span className="text-right tnum">
              {before != null && ev.rankAfter != null && <span className="text-ink-3">#{fmtInt(before)} → </span>}
              <b>{ev.rankAfter != null ? `#${fmtInt(ev.rankAfter)}` : "—"}</b>
            </span>
          </p>
        ))}
        <p className={line}>
          <span className="text-ink-2 tnum">T+{fmtClock(a.stats.info.duration)}</span>
          <span className="text-ink-2">Time of death. Leaderboard frozen.</span>
          <span className="text-ink-2">{a.me.fails ? `total +${a.me.fails * 5}:00` : "—"}</span>
          <span className="text-right">
            <span className="hl font-bold tnum">#{fmtInt(a.me.rank)}</span>
          </span>
        </p>
      </div>
    </div>
  );
}
