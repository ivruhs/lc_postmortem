// app/contest/[slug]/ResultsPageClient.tsx
"use client";

import { ContestAnalysis } from "@/lib/compute";
import ContestHeader from "@/components/ContestHeader";
import TimeBreakdownChart from "@/components/TimeBreakdownChart";
import RankTrajectoryChart from "@/components/RankTrajectoryChart";
import WhatIfSimulator from "@/components/WhatIfSimulator";
import CohortSection from "@/components/CohortSection";
import ProblemFunnelChart from "@/components/ProblemFunnelChart";
import WeaknessSummary from "@/components/WeaknessSummary";
import CoachSection from "@/components/CoachSection";
import ShareCard from "@/components/ShareCard";
import ApproximateBanner from "@/components/ApproximateBanner";
import { useState } from "react";
import Link from "next/link";

interface Props {
  analysis: ContestAnalysis;
  slug: string;
  username: string;
}

export default function ResultsPageClient({ analysis, slug, username }: Props) {
  const [compareUser, setCompareUser] = useState("");
  const {
    me,
    totalParticipants,
    isExact,
    timeBreakdown,
    rankTrajectory,
    whatIfData,
    cohortStats,
    problemFunnel,
    weaknessTags,
    coachInsights,
  } = analysis;

  return (
    <div className="relative z-10 min-h-screen">
      {/* Top bar */}
      <nav
        className="sticky top-0 z-20 px-6 py-3 flex items-center justify-between"
        style={{
          background: "rgba(10, 10, 12, 0.85)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <Link
          href="/"
          className="font-mono text-xs hover:underline"
          style={{ color: "var(--text-3)" }}
        >
          ← Home
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href={`/user/${encodeURIComponent(username)}/history`}
            className="btn-ghost"
          >
            History →
          </Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Approximate data banner */}
        {!isExact && <ApproximateBanner className="mb-6 fade-up" />}

        {/* Contest Header */}
        <ContestHeader
          analysis={analysis}
          slug={slug}
          className="mb-8 fade-up"
        />

        {/* Section 1: Time Breakdown */}
        <section
          className="card mb-8 fade-up"
          style={{ animationDelay: "60ms" }}
        >
          <h2 className="section-title mb-2">Time Loss Breakdown</h2>
          <p
            className="font-mono text-[10px] mb-5"
            style={{ color: "var(--text-3)" }}
          >
            All times are effective leaderboard times (raw solve time + 5 min per
            wrong attempt).
          </p>
          <TimeBreakdownChart
            timeBreakdown={timeBreakdown}
            contestDuration={5400}
          />
        </section>

        {/* Section 2: Rank Trajectory */}
        <section
          className="card mb-8 fade-up"
          style={{ animationDelay: "100ms" }}
        >
          <h2 className="section-title mb-5">Rank Trajectory</h2>
          <RankTrajectoryChart
            trajectory={rankTrajectory}
            timeBreakdown={timeBreakdown}
            contestStartTime={whatIfData.contestStartTime}
            isExact={isExact}
          />
        </section>

        {/* Two-column: What-If + Cohort */}
        <div
          className="grid grid-cols-1 lg:grid-cols-5 gap-8 mb-8 fade-up"
          style={{ animationDelay: "140ms" }}
        >
          <section className="card lg:col-span-3 min-w-0">
            <h2 className="section-title mb-5">What-If Simulator</h2>
            <WhatIfSimulator
              whatIfData={whatIfData}
              timeBreakdown={timeBreakdown}
            />
          </section>
          <section className="card lg:col-span-2 min-w-0">
            <h2 className="section-title mb-5">Score Cohort</h2>
            <CohortSection
              cohortStats={cohortStats}
              me={me}
              contestStartTime={whatIfData.contestStartTime}
            />
          </section>
        </div>

        {/* Section 3: Problem Funnel */}
        <section
          className="card mb-8 fade-up"
          style={{ animationDelay: "180ms" }}
        >
          <h2 className="section-title mb-5">Problem Funnel</h2>
          <p className="text-sm mb-4" style={{ color: "var(--text-2)" }}>
            How problems filtered the field. Problems with steeper drop-offs
            decided the final rankings.
          </p>
          <ProblemFunnelChart funnel={problemFunnel} me={me} />
        </section>

        {/* Two-column: Weaknesses + Coach */}
        <div
          className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8 fade-up"
          style={{ animationDelay: "220ms" }}
        >
          <section className="card min-w-0">
            <h2 className="section-title mb-5">Topic Weaknesses</h2>
            <WeaknessSummary tags={weaknessTags} />
          </section>
          <CoachSection
            insights={coachInsights}
            aiContext={{
              username,
              slug,
              isExact,
              rank: me.rank,
              totalParticipants,
              percentile: Number(
                ((me.rank / Math.max(1, totalParticipants)) * 100).toFixed(1),
              ),
              solved: me.submissions.filter((s) => s.status === 10).length,
              totalQuestions: timeBreakdown.length,
              wrongAttempts: timeBreakdown.reduce((sum, t) => sum + t.myWAs, 0),
              weaknesses: weaknessTags.map((w) => w.tag),
            }}
            style={{ animationDelay: "240ms" }}
          />
        </div>

        {/* Divider */}
        <div className="section-divider my-4" />

        {/* Compare Section */}
        <section
          className="card mb-8 fade-up"
          style={{ animationDelay: "260ms" }}
        >
          <h2 className="section-title mb-5">Compare With Another User</h2>
          <p className="text-sm mb-4" style={{ color: "var(--text-2)" }}>
            Enter a LeetCode username to see a head-to-head breakdown.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!compareUser.trim()) return;
              window.location.href = `/contest/${slug}/compare?user1=${encodeURIComponent(
                username,
              )}&user2=${encodeURIComponent(compareUser.trim())}`;
            }}
            className="flex gap-3"
          >
            <input
              className="input flex-1"
              type="text"
              placeholder="Enter username…"
              value={compareUser}
              onChange={(e) => setCompareUser(e.target.value)}
            />
            <button
              type="submit"
              className="btn-primary shrink-0"
              disabled={!compareUser.trim()}
            >
              Compare →
            </button>
          </form>
        </section>

        {/* Share Card */}
        <section
          className="card mb-10 fade-up"
          style={{ animationDelay: "300ms" }}
        >
          <h2 className="section-title mb-5">Share Your Results</h2>
          <ShareCard analysis={analysis} slug={slug} username={username} />
        </section>
      </div>
    </div>
  );
}
