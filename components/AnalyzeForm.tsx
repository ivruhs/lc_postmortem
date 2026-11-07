"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { contestLabel, fmtInt, userPath } from "@/lib/format";

interface Option {
  slug: string;
  title: string;
  totalParticipants: number;
}
interface Hit {
  username: string;
  displayName: string | null;
  rank: number;
  score: number;
}

/** Contest picker + username field with live autocomplete against the leaderboard. */
export default function AnalyzeForm({
  contests,
  defaultSlug,
  compact = false,
}: {
  contests: Option[];
  defaultSlug?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(defaultSlug ?? contests[0]?.slug ?? "");
  const [q, setQ] = useState("");
  const [rawHits, setRawHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const abort = useRef<AbortController | null>(null);

  const searchable = q.trim().length >= 2 && !!slug;
  const hits = searchable ? rawHits : [];

  useEffect(() => {
    if (!searchable) return;
    const t = setTimeout(async () => {
      abort.current?.abort();
      abort.current = new AbortController();
      try {
        const res = await fetch(`/api/contest/${slug}/search?q=${encodeURIComponent(q.trim())}`, {
          signal: abort.current.signal,
        });
        const data = await res.json();
        setRawHits(data.results ?? []);
        setActive(-1);
        setOpen(true);
      } catch {}
    }, 140);
    return () => clearTimeout(t);
  }, [q, slug, searchable]);

  function go(username: string) {
    if (!slug || !username.trim()) return;
    setPending(true);
    setOpen(false);
    router.push(userPath(slug, username.trim()));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const typed = q.trim();
    if (!typed || pending) return;
    // A highlighted suggestion is an explicit choice.
    if (open && active >= 0 && hits[active]) return go(hits[active].username);
    // Otherwise search again for exactly what's typed — the dropdown may be stale
    // (debounce in flight, or the contest was just switched).
    setPending(true);
    abort.current?.abort();
    let fresh: Hit[] = [];
    try {
      const res = await fetch(`/api/contest/${slug}/search?q=${encodeURIComponent(typed)}`);
      fresh = (await res.json()).results ?? [];
    } catch {
      // Network hiccup: let the report page decide (it has its own "no body" view).
      return go(typed);
    }
    const exact = fresh.find((h) => h.username.toLowerCase() === typed.toLowerCase());
    if (exact) return go(exact.username);
    setPending(false);
    setRawHits(fresh);
    setActive(-1);
    setOpen(fresh.length > 0);
    setError(
      fresh.length
        ? `No exact match for “${typed}” — pick one below.`
        : `No body by the name “${typed}” in ${contestLabel(slug)}.`,
    );
  }

  return (
    <form onSubmit={submit} className={`flex flex-col gap-3 ${compact ? "" : "sm:flex-row sm:items-start"}`}>
      <label className="sr-only" htmlFor={`${listId}-contest`}>Contest</label>
      <select
        id={`${listId}-contest`}
        className={`field shrink-0 appearance-none bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat pr-9 text-sm font-bold ${compact ? "" : "sm:w-60"}`}
        style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M2 4l4 4 4-4' fill='none' stroke='%231c1a24' stroke-width='2'/></svg>\")" }}
        value={slug}
        onChange={(e) => {
          setSlug(e.target.value);
          setRawHits([]);
          setError(null);
        }}
      >
        {contests.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.title}
          </option>
        ))}
      </select>

      <div className="relative min-w-0 flex-1">
        <label className="sr-only" htmlFor={`${listId}-user`}>LeetCode username</label>
        <input
          id={`${listId}-user`}
          className="field font-mono"
          placeholder="leetcode handle, e.g. upendra000"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setError(null);
          }}
          onFocus={() => hits.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {open && hits.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded border-2 border-ink bg-surface py-1 shadow-[4px_4px_0_var(--ink)]"
          >
            {hits.map((h, i) => (
              <li
                key={h.username}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(h.username);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-sm ${i === active ? "bg-highlight" : ""}`}
              >
                <span className="min-w-0 truncate">
                  <span className="font-mono text-ink">{h.username}</span>
                  {h.displayName && <span className="ml-2 text-ink-3">{h.displayName}</span>}
                </span>
                <span className="shrink-0 font-mono text-xs text-ink-3 tnum">
                  #{fmtInt(h.rank)} · {h.score} pts
                </span>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="hand mt-2 text-xl !text-bad" role="alert">{error}</p>}
      </div>

      <button type="submit" className="btn btn-primary h-11 shrink-0" disabled={!q.trim() || pending}>
        {pending ? "Opening the file…" : "Perform autopsy"}
        <span aria-hidden>→</span>
      </button>
    </form>
  );
}
