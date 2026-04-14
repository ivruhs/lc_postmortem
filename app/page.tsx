"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

interface IndexedContest {
  slug: string;
  status: "ready" | "sampled" | "indexing";
}

function HomeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [slug, setSlug] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [indexedContests, setIndexedContests] = useState<IndexedContest[]>([]);

  const errorType = searchParams.get("error");
  const errorSlug = searchParams.get("slug");
  const errorUser = searchParams.get("username");
  const indexing = searchParams.get("indexing");
  const indexSlug = searchParams.get("indexSlug");

  const [indexProgress, setIndexProgress] = useState<{
    pct: number;
    page: number;
    total: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/recent-contests")
      .then((r) => r.json())
      .then((data) => setIndexedContests(data.contests ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (indexing !== "1" || !indexSlug) return;
    setSlug(indexSlug);
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/contest/${indexSlug}/status`);
        const data = await res.json();
        if (data.status === "ready" || data.status === "sampled") {
          clearInterval(interval);
          const u = searchParams.get("username") || username;
          router.push(
            `/contest/${indexSlug}?username=${encodeURIComponent(u)}`,
          );
          return;
        }
        if (data.progress) setIndexProgress(data.progress);
      } catch {}
    }, 2000);
    return () => clearInterval(interval);
  }, [indexing, indexSlug, router, searchParams, username]);

  function getErrorMessage(): string | null {
    if (!errorType) return null;
    switch (errorType) {
      case "not_found":
        return `Contest "${errorSlug || "unknown"}" doesn't exist or has no data. Check the slug and try again.`;
      case "user_not_found":
        return `User "${errorUser || "unknown"}" didn't participate in "${errorSlug || "this contest"}".`;
      case "fetch_failed":
        return `Couldn't fetch data for "${errorSlug || "this contest"}". LeetCode might be down - try again in a minute.`;
      case "invalid_slug":
        return `"${errorSlug || ""}" doesn't look like a valid contest slug. Try something like "weekly-contest-430".`;
      case "not_fully_indexed":
        return `Contest "${errorSlug || "unknown"}" is not fully indexed yet. Please choose one from the Fully Indexed list.`;
      default:
        return "Something went wrong. Give it another shot.";
    }
  }

  function validateSlug(s: string): boolean {
    return /^(weekly|biweekly)-contest-\d+$/.test(s.trim());
  }

  const readyContests = indexedContests.filter((c) => c.status === "ready");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimSlug = slug.trim().toLowerCase();
    const trimUser = username.trim();

    if (!trimSlug || !trimUser) return;

    if (!validateSlug(trimSlug)) {
      router.push(`/?error=invalid_slug&slug=${encodeURIComponent(trimSlug)}`);
      return;
    }

    const isReady = readyContests.some((c) => c.slug === trimSlug);
    if (!isReady) {
      router.push(
        `/?error=not_fully_indexed&slug=${encodeURIComponent(trimSlug)}`,
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/contest/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contestSlug: trimSlug,
          username: trimUser,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (
          data.error?.includes("not found") ||
          data.error?.includes("Contest not found")
        ) {
          router.push(`/?error=not_found&slug=${encodeURIComponent(trimSlug)}`);
        } else if (
          data.error?.includes("not participate") ||
          data.error?.includes("not in") ||
          data.error?.includes("not found in dataset")
        ) {
          router.push(
            `/?error=user_not_found&slug=${encodeURIComponent(trimSlug)}&username=${encodeURIComponent(trimUser)}`,
          );
        } else {
          router.push(
            `/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`,
          );
        }
        return;
      }

      if (data.status === "error") {
        if (
          data.error?.includes("not found") ||
          data.error?.includes("Contest not found")
        ) {
          router.push(`/?error=not_found&slug=${encodeURIComponent(trimSlug)}`);
        } else if (
          data.error?.includes("not found in dataset") ||
          data.error?.includes("not captured") ||
          data.error?.includes("outside")
        ) {
          router.push(
            `/?error=user_not_found&slug=${encodeURIComponent(trimSlug)}&username=${encodeURIComponent(trimUser)}`,
          );
        } else {
          router.push(
            `/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`,
          );
        }
        return;
      }

      if (data.status === "ready" || data.status === "sampled") {
        router.push(
          `/contest/${trimSlug}?username=${encodeURIComponent(trimUser)}`,
        );
      } else if (data.status === "indexing") {
        router.push(
          `/?indexing=1&indexSlug=${encodeURIComponent(trimSlug)}&username=${encodeURIComponent(trimUser)}`,
        );
      } else if (data.jobId) {
        router.push(
          `/contest/${trimSlug}/loading?jobId=${data.jobId}&username=${encodeURIComponent(trimUser)}`,
        );
      } else {
        router.push(
          `/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`,
        );
      }
    } catch {
      router.push(`/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`);
    } finally {
      setLoading(false);
    }
  }

  const errorMessage = getErrorMessage();
  const isIndexing = indexing === "1" && indexSlug;

  return (
    <main className="relative z-10 min-h-screen px-4 sm:px-6 py-12 sm:py-16 lg:py-20 overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-[36px] rotate-12 hidden sm:block"
        style={{
          background:
            "linear-gradient(135deg, rgba(197,126,0,0.2), rgba(197,126,0,0.02))",
          border: "1px solid rgba(191,169,130,0.55)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-8 right-0 w-64 h-44 rounded-[28px] -rotate-6 hidden sm:block"
        style={{
          background:
            "linear-gradient(160deg, rgba(47,126,151,0.15), rgba(47,126,151,0.02))",
          border: "1px solid rgba(191,169,130,0.45)",
        }}
      />

      <section className="relative max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-8 lg:gap-10 items-start w-full min-w-0">
        <div className="flex flex-col gap-6 min-w-0">
          <div
            className="fade-up card"
            style={{
              background:
                "linear-gradient(150deg, rgba(255,253,248,0.96), rgba(246,239,224,0.98))",
            }}
          >
            <p
              className="font-mono text-xs uppercase tracking-[0.22em] mb-4"
              style={{ color: "var(--amber)" }}
            >
              LeetCode Contest · Post-Mortem Engine
            </p>
            <h1
              className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.04] mb-6"
              style={{ letterSpacing: "-0.02em" }}
            >
              Decode the hidden story
              <br />
              <em className="font-normal">behind your contest rank</em>
            </h1>
            <p
              className="text-base sm:text-[17px] leading-relaxed max-w-xl"
              style={{ color: "var(--text-2)" }}
            >
              Deep-dive analysis for LeetCode Weekly &amp; Biweekly contests.
              Rank trajectory, time-loss investigation, what-if simulations, and
              weakness diagnostics — all in one research-style report.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="card-inner">
                <p
                  className="font-mono text-[10px] uppercase tracking-wider"
                  style={{ color: "var(--text-3)" }}
                >
                  Forensic
                </p>
                <p className="font-serif text-xl leading-tight mt-1">
                  Timeline
                </p>
              </div>
              <div className="card-inner">
                <p
                  className="font-mono text-[10px] uppercase tracking-wider"
                  style={{ color: "var(--text-3)" }}
                >
                  Counterfactual
                </p>
                <p className="font-serif text-xl leading-tight mt-1">What-If</p>
              </div>
              <div className="card-inner">
                <p
                  className="font-mono text-[10px] uppercase tracking-wider"
                  style={{ color: "var(--text-3)" }}
                >
                  Precision
                </p>
                <p className="font-serif text-xl leading-tight mt-1">
                  Rank Math
                </p>
              </div>
            </div>
          </div>

          <div className="fade-up" style={{ animationDelay: "80ms" }}>
            {errorMessage && (
              <div
                className="w-full mb-5 flex items-start gap-3 p-4 rounded-xl font-mono text-sm"
                style={{
                  background: "var(--red-dim)",
                  border: "1px solid rgba(199, 74, 60, 0.28)",
                  color: "var(--red)",
                }}
              >
                <span className="shrink-0 text-base leading-none">X</span>
                <span>{errorMessage}</span>
              </div>
            )}

            {isIndexing && (
              <div
                className="w-full mb-5 flex flex-col gap-3 p-4 rounded-xl"
                style={{
                  background: "var(--amber-dim)",
                  border: "1px solid rgba(197, 126, 0, 0.32)",
                }}
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span
                    className="font-mono text-xs uppercase tracking-widest"
                    style={{ color: "var(--amber)" }}
                  >
                    Indexing {indexSlug}
                  </span>
                  {indexProgress && (
                    <span
                      className="font-mono text-xs"
                      style={{ color: "var(--text-2)" }}
                    >
                      Page {indexProgress.page}/{indexProgress.total} (
                      {indexProgress.pct}%)
                    </span>
                  )}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${indexProgress?.pct ?? 5}%` }}
                  />
                </div>
                <p
                  className="font-mono text-xs"
                  style={{ color: "var(--text-3)" }}
                >
                  Full contest data is being indexed. This takes a few minutes
                  for large contests.
                </p>
              </div>
            )}
          </div>
        </div>

        {indexedContests.length > 0 && (
          <aside className="w-full fade-up" style={{ animationDelay: "160ms" }}>
            <div className="card">
              <p
                className="font-mono text-xs uppercase tracking-widest mb-4"
                style={{ color: "var(--text-3)" }}
              >
                Available Contests
              </p>

              {readyContests.length > 0 && (
                <div className="mb-5">
                  <p
                    className="font-mono text-[10px] uppercase tracking-widest mb-2 flex items-center gap-2"
                    style={{ color: "var(--green)" }}
                  >
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full"
                      style={{ background: "var(--green)" }}
                    />
                    Fully Indexed — exact data
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {readyContests.map((c) => (
                      <button
                        key={c.slug}
                        className="btn-ghost"
                        onClick={() => setSlug(c.slug)}
                        style={{
                          borderColor:
                            slug === c.slug ? "var(--green)" : undefined,
                          background:
                            slug === c.slug
                              ? "rgba(31, 139, 91, 0.12)"
                              : undefined,
                        }}
                      >
                        {c.slug.replace(
                          /(weekly|biweekly)-contest-/,
                          (m, p1) => (p1 === "weekly" ? "WC " : "BWC "),
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="w-full mt-6">
                <div
                  className="card-inner flex flex-col gap-5"
                  style={{
                    background:
                      "linear-gradient(160deg, rgba(255,253,248,0.98), rgba(239,228,206,0.96))",
                  }}
                >
                  <p
                    className="font-mono text-[10px] uppercase tracking-[0.18em]"
                    style={{ color: "var(--text-3)" }}
                  >
                    Launch Analysis
                  </p>

                  <div className="flex flex-col gap-2">
                    <label
                      className="font-mono text-xs uppercase tracking-widest"
                      style={{ color: "var(--text-3)" }}
                      htmlFor="contest-slug"
                    >
                      Contest Slug
                    </label>
                    <input
                      id="contest-slug"
                      className="input"
                      type="text"
                      placeholder="weekly-contest-430"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      disabled={loading || !!isIndexing}
                      autoComplete="off"
                    />
                    <p
                      className="font-mono text-[10px]"
                      style={{ color: "var(--text-3)" }}
                    >
                      Select a contest from the list above.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label
                      className="font-mono text-xs uppercase tracking-widest"
                      style={{ color: "var(--text-3)" }}
                      htmlFor="username"
                    >
                      LeetCode Username
                    </label>
                    <input
                      id="username"
                      className="input"
                      type="text"
                      placeholder="tourist"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={loading || !!isIndexing}
                      autoComplete="off"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-primary mt-1"
                    disabled={
                      !slug.trim() ||
                      !username.trim() ||
                      loading ||
                      !!isIndexing ||
                      !readyContests.some(
                        (c) => c.slug === slug.trim().toLowerCase(),
                      )
                    }
                  >
                    {loading ? "Analyzing..." : "Run Post-Mortem ->"}
                  </button>
                </div>
              </form>
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="relative z-10 min-h-screen flex items-center justify-center">
          <p className="font-mono text-sm" style={{ color: "var(--text-3)" }}>
            Loading...
          </p>
        </main>
      }
    >
      <HomeInner />
    </Suspense>
  );
}
