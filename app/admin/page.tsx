"use client";

import { useCallback, useEffect, useState } from "react";
import { fmtInt } from "@/lib/format";

interface Row { slug: string; title: string; participants: number; fetchedAt: number }

export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [authed, setAuthed] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [storage, setStorage] = useState("");
  const [slug, setSlug] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [watch, setWatch] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ pct: number; page: number; total: number } | null>(null);

  const load = useCallback(async (s: string) => {
    const res = await fetch("/api/admin/contests", { headers: { "x-admin-secret": s } });
    if (!res.ok) return false;
    const data = await res.json();
    setRows(data.contests);
    setStorage(data.storage);
    return true;
  }, []);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem("pm-admin");
    } catch {}
    if (!saved) return;
    const s = saved;
    fetch("/api/admin/contests", { headers: { "x-admin-secret": s } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setRows(data.contests);
        setStorage(data.storage);
        setSecret(s);
        setAuthed(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!watch) return;
    const t = setInterval(async () => {
      const data = await (await fetch(`/api/contest/${watch}/status`)).json();
      if (data.status === "ready") {
        setWatch(null);
        setProgress(null);
        setMsg({ ok: true, text: `${watch} indexed.` });
        load(secret);
      } else if (data.status === "failed") {
        setWatch(null);
        setMsg({ ok: false, text: data.progress?.error ?? "Indexing failed" });
      } else if (data.progress) setProgress(data.progress);
    }, 2000);
    return () => clearInterval(t);
  }, [watch, secret, load]);

  if (!authed) {
    return (
      <div className="mx-auto max-w-sm px-4 py-24">
        <p className="eyebrow">Staff only</p>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await load(secret)) {
              setAuthed(true);
              try { sessionStorage.setItem("pm-admin", secret); } catch {}
            } else setMsg({ ok: false, text: "Wrong secret." });
          }}
        >
          <input type="password" className="field" placeholder="ADMIN_SECRET" value={secret} onChange={(e) => setSecret(e.target.value)} />
          <button className="btn btn-primary" disabled={!secret}>Unlock</button>
          {msg && <p className="text-sm text-bad">{msg.text}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Mortuary admin · storage: {storage}</p>
      <h1 className="display mt-3 text-4xl">Intake desk</h1>
      <form
        className="mt-6 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          const res = await fetch("/api/admin/index", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-admin-secret": secret },
            body: JSON.stringify({ slug }),
          });
          const data = await res.json();
          setMsg({ ok: res.ok, text: data.message ?? data.error });
          if (res.ok && !data.message?.includes("already")) setWatch(slug.trim().toLowerCase());
        }}
      >
        <input className="field font-mono" placeholder="weekly-contest-527" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <button className="btn btn-primary" disabled={!slug.trim() || !!watch}>Index</button>
      </form>
      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-good" : "text-bad"}`}>{msg.text}</p>}
      {watch && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full bg-signal transition-[width]" style={{ width: `${progress?.pct ?? 1}%` }} />
          </div>
          <p className="mt-1.5 font-mono text-xs text-ink-3">{progress ? `${progress.page}/${progress.total} pages` : "starting…"}</p>
        </div>
      )}
      <p className="mt-6 text-sm text-ink-3">
        On serverless hosts, index from your machine instead: <code className="font-mono text-ink-2">npm run index -- weekly-contest-527</code>, then commit <code className="font-mono text-ink-2">data/contests/</code>.
      </p>
      <ul className="panel mt-8 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.slug} className="flex justify-between px-4 py-3 text-sm">
            <span className="font-mono">{r.slug}</span>
            <span className="text-ink-3">{fmtInt(r.participants)} · {new Date(r.fetchedAt).toLocaleDateString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
