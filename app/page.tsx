"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";

interface IndexedContest {
  slug: string;
  status: "ready" | "sampled" | "indexing";
}

/* ── Inner component that reads search params ─────────────────────────────── */
function HomeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [slug, setSlug] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [indexedContests, setIndexedContests] = useState<IndexedContest[]>([]);

  // Error + indexing params from URL
  const errorType = searchParams.get("error");
  const errorSlug = searchParams.get("slug");
  const errorUser = searchParams.get("username");
  const indexing = searchParams.get("indexing");
  const indexSlug = searchParams.get("indexSlug");

  // Indexing progress state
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

  // Auto-poll indexing progress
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
        return `Couldn't fetch data for "${errorSlug || "this contest"}". LeetCode might be down — try again in a minute.`;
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimSlug = slug.trim().toLowerCase();
    const trimUser = username.trim();

    if (!trimSlug || !trimUser) return;

    if (!validateSlug(trimSlug)) {
      router.push(`/?error=invalid_slug&slug=${encodeURIComponent(trimSlug)}`);
      return;
    }

    const isFullyIndexed = fullContests.some((c) => c.slug === trimSlug);
    if (!isFullyIndexed) {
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

      // Handle HTTP errors (4xx, 5xx)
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

      // Handle application-level errors (HTTP 200 but status: "error")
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
        // Fallback: unknown response shape
        router.push(
          `/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`,
        );
      }
    } catch (err) {
      router.push(`/?error=fetch_failed&slug=${encodeURIComponent(trimSlug)}`);
    } finally {
      setLoading(false);
    }
  }

  const errorMessage = getErrorMessage();
  const isIndexing = indexing === "1" && indexSlug;

  // Split contests by status
  const fullContests = indexedContests.filter((c) => c.status === "ready");
  const sampledContests = indexedContests.filter((c) => c.status === "sampled");

  return (
    <main className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6 py-20">
      {/* Hero */}
      <div className="text-center max-w-xl mx-auto mb-12 fade-up">
        <p
          className="font-mono text-xs uppercase tracking-[0.2em] mb-4"
          style={{ color: "var(--amber)" }}
        >
          Post-Mortem Engine
        </p>
        <h1
          className="font-serif text-4xl sm:text-5xl font-bold leading-tight mb-5"
          style={{ letterSpacing: "-0.02em" }}
        >
          What <em className="font-normal">really</em> happened
          <br />
          in your contest?
        </h1>
        <p
          className="text-base leading-relaxed max-w-md mx-auto"
          style={{ color: "var(--text-2)" }}
        >
          Rank trajectory, time loss breakdown, what-if scenarios, weakness
          analysis — the deep insights LeetCode doesn&apos;t show you.
        </p>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          className="w-full max-w-lg mb-6 fade-up flex items-start gap-3 p-4 rounded-lg font-mono text-sm"
          style={{
            background: "var(--red-dim)",
            border: "1px solid rgba(248, 113, 113, 0.2)",
            color: "var(--red)",
          }}
        >
          <span className="shrink-0 text-base leading-none">✕</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Indexing Progress Banner */}
      {isIndexing && (
        <div
          className="w-full max-w-lg mb-6 fade-up flex flex-col gap-3 p-4 rounded-lg"
          style={{
            background: "var(--amber-dim)",
            border: "1px solid rgba(229, 160, 13, 0.2)",
          }}
        >
          <div className="flex items-center gap-3">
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
          <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
            Full contest data is being indexed. This takes a few minutes for
            large contests.
          </p>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg fade-up"
        style={{ animationDelay: "80ms" }}
      >
        <div className="card flex flex-col gap-4">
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
              Only fully indexed contests are allowed from this page.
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
            className="btn-primary mt-2"
            disabled={
              !slug.trim() ||
              !username.trim() ||
              loading ||
              !!isIndexing ||
              !fullContests.some((c) => c.slug === slug.trim().toLowerCase())
            }
          >
            {loading ? "Analyzing…" : "Run Post-Mortem →"}
          </button>
        </div>
      </form>

      {/* Indexed Contests */}
      {indexedContests.length > 0 && (
        <div
          className="w-full max-w-lg mt-10 fade-up"
          style={{ animationDelay: "160ms" }}
        >
          <p
            className="font-mono text-xs uppercase tracking-widest mb-4"
            style={{ color: "var(--text-3)" }}
          >
            Available Contests
          </p>

          {/* Fully Indexed */}
          {fullContests.length > 0 && (
            <div className="mb-4">
              <p
                className="font-mono text-[10px] uppercase tracking-widest mb-2 flex items-center gap-2"
                style={{ color: "var(--green)" }}
              >
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full"
                  style={{ background: "var(--green)" }}
                />
                Fully Indexed — most accurate
              </p>
              <div className="flex flex-wrap gap-2">
                {fullContests.map((c) => (
                  <button
                    key={c.slug}
                    className="btn-ghost"
                    onClick={() => setSlug(c.slug)}
                    style={{
                      borderColor: slug === c.slug ? "var(--green)" : undefined,
                    }}
                  >
                    {c.slug.replace(/(weekly|biweekly)-contest-/, (m, p1) =>
                      p1 === "weekly" ? "WC " : "BWC ",
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sampled */}
          {sampledContests.length > 0 && (
            <div>
              <p
                className="font-mono text-[10px] uppercase tracking-widest mb-2 flex items-center gap-2"
                style={{ color: "var(--amber)" }}
              >
                <span
                  className="inline-block w-1.5 h-1.5 rounded-sm"
                  style={{ background: "var(--amber)" }}
                />
                Sampled — approximate (±300 rank)
              </p>
              <div className="flex flex-wrap gap-2">
                {sampledContests.map((c) => (
                  <button
                    key={c.slug}
                    className="btn-ghost"
                    onClick={() => setSlug(c.slug)}
                    style={{
                      borderColor: slug === c.slug ? "var(--amber)" : undefined,
                    }}
                  >
                    {c.slug.replace(/(weekly|biweekly)-contest-/, (m, p1) =>
                      p1 === "weekly" ? "WC " : "BWC ",
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer hint */}
      <p
        className="font-mono text-xs mt-12 text-center fade-up"
        style={{ color: "var(--text-3)", animationDelay: "240ms" }}
      >
        For contests &lt; 30 days old, data is indexed in full. Older contests
        use stratified sampling.
      </p>
    </main>
  );
}

/* ── Page wrapper with Suspense ───────────────────────────────────────────── */
export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="relative z-10 min-h-screen flex items-center justify-center">
          <p className="font-mono text-sm" style={{ color: "var(--text-3)" }}>
            Loading…
          </p>
        </main>
      }
    >
      <HomeInner />
    </Suspense>
  );
}
