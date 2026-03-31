"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";

function LoadingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const jobId = searchParams.get("jobId");
  const username = searchParams.get("username") || "";
  const slug =
    typeof window !== "undefined"
      ? window.location.pathname.split("/")[2]
      : "";

  const [progress, setProgress] = useState<{
    pct: number;
    stage: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  // Track elapsed time
  useEffect(() => {
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!jobId) {
      setError("No job ID provided. Something went wrong.");
      return;
    }

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/job/${jobId}/status`);
        if (!res.ok) {
          setError("Failed to check job status. The server might be busy.");
          return;
        }
        const data = await res.json();

        if (data.state === "completed") {
          clearInterval(interval);
          router.push(
            `/contest/${slug}?username=${encodeURIComponent(username)}`
          );
          return;
        }

        if (data.state === "failed") {
          clearInterval(interval);
          setError(
            data.error ||
            "Sampling job failed. LeetCode might be rate-limiting us."
          );
          return;
        }

        if (data.progress) {
          setProgress(data.progress);
        }
      } catch {
        // Network error — don't clear interval, just retry
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [jobId, slug, username, router]);

  return (
    <main className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        {/* Header */}
        <p
          className="font-mono text-xs uppercase tracking-[0.2em] mb-3 fade-up"
          style={{ color: "var(--amber)" }}
        >
          Sampling Contest Data
        </p>
        <h1
          className="font-serif text-2xl font-semibold mb-2 fade-up"
          style={{ animationDelay: "40ms" }}
        >
          Building your analysis…
        </h1>
        <p
          className="text-sm mb-8 fade-up"
          style={{ color: "var(--text-2)", animationDelay: "80ms" }}
        >
          Fetching stratified sample pages from LeetCode. This usually takes
          30–90 seconds.
        </p>

        {/* Error */}
        {error && (
          <div
            className="mb-6 p-4 rounded-lg text-left font-mono text-sm fade-up flex items-start gap-3"
            style={{
              background: "var(--red-dim)",
              border: "1px solid rgba(248, 113, 113, 0.2)",
              color: "var(--red)",
            }}
          >
            <span className="shrink-0">✕</span>
            <div>
              <p>{error}</p>
              <button
                className="btn-ghost mt-3"
                onClick={() => router.push("/")}
              >
                ← Back to home
              </button>
            </div>
          </div>
        )}

        {/* Progress */}
        {!error && (
          <div className="fade-up" style={{ animationDelay: "120ms" }}>
            <div className="card">
              <div className="flex justify-between items-center mb-3">
                <span
                  className="font-mono text-xs"
                  style={{ color: "var(--text-3)" }}
                >
                  {progress?.stage || "Connecting…"}
                </span>
                <span
                  className="font-mono text-xs font-semibold"
                  style={{ color: "var(--amber)" }}
                >
                  {progress?.pct ?? 0}%
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress?.pct ?? 2}%` }}
                />
              </div>
              <p
                className="font-mono text-xs mt-3"
                style={{ color: "var(--text-3)" }}
              >
                Elapsed: {Math.floor(elapsed / 60)}m{" "}
                {String(elapsed % 60).padStart(2, "0")}s
              </p>
            </div>

            {/* Timeout warning */}
            {elapsed > 120 && (
              <div
                className="mt-4 p-3 rounded-lg font-mono text-xs text-left"
                style={{
                  background: "var(--amber-dim)",
                  border: "1px solid rgba(229, 160, 13, 0.2)",
                  color: "var(--amber)",
                }}
              >
                This is taking longer than usual. LeetCode might be
                rate-limiting requests. You can{" "}
                <button
                  className="underline font-semibold"
                  onClick={() => router.push("/")}
                >
                  go back
                </button>{" "}
                and try again later.
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function LoadingPage() {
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
      <LoadingInner />
    </Suspense>
  );
}
