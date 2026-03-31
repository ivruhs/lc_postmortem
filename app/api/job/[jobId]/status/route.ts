// app/api/job/[jobId]/status/route.ts

import { NextRequest, NextResponse } from "next/server";
import { samplingQueue } from "@/lib/queue";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> },
) {
  try {
    const { jobId } = await params;
    const job = await samplingQueue.getJob(jobId);

    if (!job) {
      return NextResponse.json({ state: "not_found" }, { status: 404 });
    }

    const state = await job.getState();
    const progress = job.progress as { pct?: number; stage?: string } | number;

    // BullMQ progress can be a number (legacy) or our custom object
    const pct =
      typeof progress === "object" && progress !== null
        ? (progress.pct ?? 0)
        : typeof progress === "number"
          ? progress
          : 0;

    const stage =
      typeof progress === "object" && progress !== null
        ? (progress.stage ?? "Processing...")
        : "Processing...";

    return NextResponse.json({
      state,
      pct,
      stage,
      failedReason: job.failedReason ?? null,
    });
  } catch (err: any) {
    console.error("[job/status] Error:", err);
    return NextResponse.json(
      { state: "error", error: err.message },
      { status: 500 },
    );
  }
}
