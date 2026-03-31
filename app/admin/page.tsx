// app/admin/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";

interface ContestEntry {
    slug: string;
    status: string;
}

export default function AdminPage() {
    const [secret, setSecret] = useState("");
    const [authenticated, setAuthenticated] = useState(false);
    const [authError, setAuthError] = useState(false);

    // Index form
    const [slug, setSlug] = useState("");
    const [mode, setMode] = useState<"full" | "sampled">("sampled");
    const [indexing, setIndexing] = useState(false);
    const [indexMessage, setIndexMessage] = useState("");

    // Contests list
    const [contests, setContests] = useState<ContestEntry[]>([]);
    const [loadingContests, setLoadingContests] = useState(false);

    // Progress polling
    const [progressSlug, setProgressSlug] = useState<string | null>(null);
    const [progress, setProgress] = useState<{
        pct: number;
        page: number;
        total: number;
    } | null>(null);

    const headers = useCallback(() => ({
        "Content-Type": "application/json",
        "x-admin-secret": secret,
    }), [secret]);

    // Load contests after auth
    const loadContests = useCallback(async () => {
        setLoadingContests(true);
        try {
            const res = await fetch("/api/admin/contests", { headers: headers() });
            if (res.status === 401) {
                setAuthenticated(false);
                setAuthError(true);
                return;
            }
            const data = await res.json();
            setContests(data.contests ?? []);
        } catch { }
        setLoadingContests(false);
    }, [headers]);

    useEffect(() => {
        if (authenticated) loadContests();
    }, [authenticated, loadContests]);

    // Poll indexing progress
    useEffect(() => {
        if (!progressSlug) return;
        const interval = setInterval(async () => {
            try {
                const res = await fetch(`/api/contest/${progressSlug}/status`);
                const data = await res.json();
                if (data.status === "ready" || data.status === "sampled") {
                    clearInterval(interval);
                    setProgressSlug(null);
                    setProgress(null);
                    setIndexMessage(`✓ ${progressSlug} is now ${data.status}!`);
                    loadContests();
                    return;
                }
                if (data.progress) setProgress(data.progress);
            } catch { }
        }, 3000);
        return () => clearInterval(interval);
    }, [progressSlug, loadContests]);

    async function handleAuth(e: React.FormEvent) {
        e.preventDefault();
        setAuthError(false);
        // Test auth by fetching contests
        try {
            const res = await fetch("/api/admin/contests", {
                headers: {
                    "x-admin-secret": secret,
                },
            });
            if (res.ok) {
                setAuthenticated(true);
                const data = await res.json();
                setContests(data.contests ?? []);
            } else {
                setAuthError(true);
            }
        } catch {
            setAuthError(true);
        }
    }

    async function handleIndex(e: React.FormEvent) {
        e.preventDefault();
        if (!slug.trim()) return;

        setIndexing(true);
        setIndexMessage("");
        setProgress(null);

        try {
            const res = await fetch("/api/admin/index", {
                method: "POST",
                headers: headers(),
                body: JSON.stringify({ slug: slug.trim().toLowerCase(), mode }),
            });
            const data = await res.json();

            if (!res.ok) {
                setIndexMessage(`✕ ${data.error}`);
            } else {
                setIndexMessage(`⟳ ${data.message}`);
                setProgressSlug(slug.trim().toLowerCase());
                // Refresh contests list after a delay
                setTimeout(() => loadContests(), 5000);
            }
        } catch (err: any) {
            setIndexMessage(`✕ ${err.message || "Network error"}`);
        }
        setIndexing(false);
    }

    // ── Login Screen ──────────────────────────────────────────────────────────
    if (!authenticated) {
        return (
            <main className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
                <div className="card w-full max-w-sm">
                    <p
                        className="font-mono text-xs uppercase tracking-widest mb-6"
                        style={{ color: "var(--text-3)" }}
                    >
                        Admin Access
                    </p>
                    <form onSubmit={handleAuth} className="flex flex-col gap-4">
                        <input
                            className="input"
                            type="password"
                            placeholder="Admin secret"
                            value={secret}
                            onChange={(e) => setSecret(e.target.value)}
                            autoFocus
                        />
                        {authError && (
                            <p className="font-mono text-xs" style={{ color: "var(--red)" }}>
                                Invalid secret. Access denied.
                            </p>
                        )}
                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={!secret.trim()}
                        >
                            Authenticate →
                        </button>
                    </form>
                    <a
                        href="/"
                        className="block text-center mt-4 font-mono text-xs hover:underline"
                        style={{ color: "var(--text-3)" }}
                    >
                        ← Back to home
                    </a>
                </div>
            </main>
        );
    }

    // ── Admin Panel ───────────────────────────────────────────────────────────
    return (
        <div className="relative z-10 min-h-screen">
            {/* Sticky nav */}
            <nav
                className="sticky top-0 z-20 px-6 py-3 flex items-center justify-between"
                style={{
                    background: "rgba(10, 10, 12, 0.85)",
                    backdropFilter: "blur(12px)",
                    borderBottom: "1px solid var(--border)",
                }}
            >
                <a
                    href="/"
                    className="font-mono text-xs hover:underline"
                    style={{ color: "var(--text-3)" }}
                >
                    ← Home
                </a>
                <span
                    className="font-mono text-xs uppercase tracking-widest"
                    style={{ color: "var(--amber)" }}
                >
                    Admin Panel
                </span>
                <button
                    className="font-mono text-xs hover:underline"
                    style={{ color: "var(--text-3)" }}
                    onClick={() => {
                        setAuthenticated(false);
                        setSecret("");
                    }}
                >
                    Logout
                </button>
            </nav>

            <main className="max-w-3xl mx-auto px-6 py-10">
                {/* ── Fetch Data Section ───────────────────────────────────────── */}
                <section className="card mb-8 fade-up">
                    <h2 className="section-title mb-1">Fetch Contest Data</h2>
                    <p
                        className="font-mono text-xs mb-6"
                        style={{ color: "var(--text-3)" }}
                    >
                        Trigger a full index or stratified sample for any contest.
                    </p>

                    <form onSubmit={handleIndex} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <label
                                className="font-mono text-xs uppercase tracking-widest"
                                style={{ color: "var(--text-3)" }}
                                htmlFor="admin-slug"
                            >
                                Contest Slug
                            </label>
                            <input
                                id="admin-slug"
                                className="input"
                                type="text"
                                placeholder="weekly-contest-493"
                                value={slug}
                                onChange={(e) => setSlug(e.target.value)}
                                disabled={indexing}
                            />
                        </div>

                        {/* Mode selector */}
                        <div className="flex flex-col gap-2">
                            <p
                                className="font-mono text-xs uppercase tracking-widest"
                                style={{ color: "var(--text-3)" }}
                            >
                                Mode
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    className="card-inner flex-1 text-center cursor-pointer transition-all"
                                    style={{
                                        borderColor:
                                            mode === "full" ? "var(--green)" : "var(--border)",
                                        background:
                                            mode === "full"
                                                ? "rgba(52, 211, 153, 0.06)"
                                                : "transparent",
                                    }}
                                    onClick={() => setMode("full")}
                                >
                                    <p
                                        className="font-mono text-sm font-semibold mb-1"
                                        style={{
                                            color:
                                                mode === "full" ? "var(--green)" : "var(--text-2)",
                                        }}
                                    >
                                        ⬢ Full Index
                                    </p>
                                    <p
                                        className="font-mono text-[10px]"
                                        style={{ color: "var(--text-3)" }}
                                    >
                                        All pages. Exact ranks. 5-15 min.
                                    </p>
                                </button>
                                <button
                                    type="button"
                                    className="card-inner flex-1 text-center cursor-pointer transition-all"
                                    style={{
                                        borderColor:
                                            mode === "sampled" ? "var(--amber)" : "var(--border)",
                                        background:
                                            mode === "sampled"
                                                ? "rgba(229, 160, 13, 0.06)"
                                                : "transparent",
                                    }}
                                    onClick={() => setMode("sampled")}
                                >
                                    <p
                                        className="font-mono text-sm font-semibold mb-1"
                                        style={{
                                            color:
                                                mode === "sampled" ? "var(--amber)" : "var(--text-2)",
                                        }}
                                    >
                                        ◇ Sampled
                                    </p>
                                    <p
                                        className="font-mono text-[10px]"
                                        style={{ color: "var(--text-3)" }}
                                    >
                                        ~200 pages. ±300 rank. ~2 min.
                                    </p>
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={!slug.trim() || indexing}
                        >
                            {indexing ? "Triggering…" : `Start ${mode === "full" ? "Full Index" : "Sampling"} →`}
                        </button>
                    </form>

                    {/* Status message */}
                    {indexMessage && (
                        <div
                            className="mt-4 p-3 rounded-lg font-mono text-xs"
                            style={{
                                background: indexMessage.startsWith("✕")
                                    ? "var(--red-dim)"
                                    : indexMessage.startsWith("✓")
                                        ? "rgba(52, 211, 153, 0.08)"
                                        : "var(--amber-dim)",
                                border: `1px solid ${indexMessage.startsWith("✕")
                                    ? "rgba(248, 113, 113, 0.2)"
                                    : indexMessage.startsWith("✓")
                                        ? "rgba(52, 211, 153, 0.2)"
                                        : "rgba(229, 160, 13, 0.2)"
                                    }`,
                                color: indexMessage.startsWith("✕")
                                    ? "var(--red)"
                                    : indexMessage.startsWith("✓")
                                        ? "var(--green)"
                                        : "var(--amber)",
                            }}
                        >
                            {indexMessage}
                        </div>
                    )}

                    {/* Progress bar */}
                    {progressSlug && (
                        <div className="mt-4">
                            <div className="flex items-center gap-3 mb-2">
                                <span
                                    className="font-mono text-xs"
                                    style={{ color: "var(--amber)" }}
                                >
                                    Indexing {progressSlug}
                                </span>
                                {progress && (
                                    <span
                                        className="font-mono text-xs"
                                        style={{ color: "var(--text-3)" }}
                                    >
                                        Page {progress.page}/{progress.total} ({progress.pct}%)
                                    </span>
                                )}
                            </div>
                            <div className="progress-track">
                                <div
                                    className="progress-fill"
                                    style={{ width: `${progress?.pct ?? 3}%` }}
                                />
                            </div>
                        </div>
                    )}
                </section>

                {/* ── Indexed Contests ──────────────────────────────────────────── */}
                <section className="card fade-up" style={{ animationDelay: "60ms" }}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="section-title mb-0">Indexed Contests</h2>
                        <button
                            className="font-mono text-xs hover:underline"
                            style={{ color: "var(--text-3)" }}
                            onClick={loadContests}
                            disabled={loadingContests}
                        >
                            {loadingContests ? "Refreshing…" : "Refresh"}
                        </button>
                    </div>

                    {contests.length === 0 ? (
                        <p
                            className="font-mono text-xs py-6 text-center"
                            style={{ color: "var(--text-3)" }}
                        >
                            {loadingContests
                                ? "Loading…"
                                : "No contests indexed yet."}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full font-mono text-xs">
                                <thead>
                                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                                        <th
                                            className="text-left py-2 pr-4"
                                            style={{ color: "var(--text-3)" }}
                                        >
                                            Contest
                                        </th>
                                        <th
                                            className="text-center py-2 px-3"
                                            style={{ color: "var(--text-3)" }}
                                        >
                                            Status
                                        </th>
                                        <th
                                            className="text-right py-2 pl-3"
                                            style={{ color: "var(--text-3)" }}
                                        >
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {contests.map((c, i) => (
                                        <tr
                                            key={c.slug}
                                            style={{
                                                borderBottom: "1px solid var(--border)",
                                                background:
                                                    i % 2 === 1
                                                        ? "rgba(255,255,255,0.01)"
                                                        : "transparent",
                                            }}
                                        >
                                            <td className="py-2.5 pr-4" style={{ color: "var(--text)" }}>
                                                {c.slug}
                                            </td>
                                            <td className="py-2.5 px-3 text-center">
                                                <span
                                                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider"
                                                    style={{
                                                        background:
                                                            c.status === "ready"
                                                                ? "rgba(52, 211, 153, 0.1)"
                                                                : c.status === "sampled"
                                                                    ? "rgba(229, 160, 13, 0.1)"
                                                                    : "rgba(148, 163, 184, 0.1)",
                                                        color:
                                                            c.status === "ready"
                                                                ? "var(--green)"
                                                                : c.status === "sampled"
                                                                    ? "var(--amber)"
                                                                    : "var(--text-3)",
                                                    }}
                                                >
                                                    <span
                                                        className="w-1.5 h-1.5 rounded-full"
                                                        style={{
                                                            background:
                                                                c.status === "ready"
                                                                    ? "var(--green)"
                                                                    : c.status === "sampled"
                                                                        ? "var(--amber)"
                                                                        : "var(--text-3)",
                                                        }}
                                                    />
                                                    {c.status === "ready"
                                                        ? "Full"
                                                        : c.status === "sampled"
                                                            ? "Sampled"
                                                            : c.status}
                                                </span>
                                            </td>
                                            <td className="py-2.5 pl-3 text-right">
                                                <button
                                                    className="font-mono text-[10px] hover:underline"
                                                    style={{ color: "var(--text-3)" }}
                                                    onClick={() => {
                                                        setSlug(c.slug);
                                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                                    }}
                                                >
                                                    Re-index ↑
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
