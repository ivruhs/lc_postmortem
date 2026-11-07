// lib/storage/codec.ts
//
// Compact on-disk format for contest datasets.
//
// The naive JSON form repeats keys and absolute timestamps for 30–45k
// participants (~6–8 MB). The columnar form below stores each participant as a
// tuple with contest-relative seconds and question indices, which roughly
// halves the raw size and gzips ~2× better (≈0.5 MB per contest).

import { gzipSync, gunzipSync } from "node:zlib";
import {
  ContestDataset,
  ContestSummary,
  Participant,
  ParticipantSubmission,
} from "@/types";

export const CODEC_VERSION = 2;

/** [username, rank, score, finishRel | -1, flatSubs, displayName?] where flatSubs = [qIdx, acRel, fails, …] */
type Row =
  | [string, number, number, number, number[]]
  | [string, number, number, number, number[], string];

interface EncodedDataset {
  v: typeof CODEC_VERSION;
  contestInfo: ContestDataset["contestInfo"];
  problemTags: ContestDataset["problemTags"];
  totalParticipants: number;
  fetchedAt: number;
  rows: Row[];
}

export function encodeDataset(ds: ContestDataset): EncodedDataset {
  const start = ds.contestInfo.startTime;
  const qIndex = new Map(
    ds.contestInfo.questions.map((q, i) => [q.questionId, i]),
  );
  const rows: Row[] = ds.participants.map((p) => {
    const flat: number[] = [];
    for (const s of p.submissions) {
      if (s.status !== 10) continue;
      const qi = qIndex.get(s.problemSlug);
      if (qi === undefined) continue;
      flat.push(qi, s.timestamp - start, s.failCount);
    }
    const row: Row = [
      p.username,
      p.rank,
      p.score,
      p.score > 0 && p.finishTime > 0 ? p.finishTime - start : -1,
      flat,
    ];
    if (p.displayName) row.push(p.displayName);
    return row;
  });
  return {
    v: CODEC_VERSION,
    contestInfo: ds.contestInfo,
    problemTags: ds.problemTags,
    totalParticipants: ds.totalParticipants,
    fetchedAt: ds.fetchedAt,
    rows,
  };
}

export function decodeDataset(enc: EncodedDataset): ContestDataset {
  const start = enc.contestInfo.startTime;
  const qs = enc.contestInfo.questions;
  const participants: Participant[] = enc.rows.map(
    ([username, rank, score, finishRel, flat, displayName]) => {
      const submissions: ParticipantSubmission[] = [];
      for (let i = 0; i < flat.length; i += 3) {
        submissions.push({
          problemSlug: qs[flat[i]].questionId,
          status: 10,
          timestamp: start + flat[i + 1],
          failCount: flat[i + 2],
        });
      }
      return {
        username,
        ...(displayName ? { displayName } : {}),
        rank,
        score,
        finishTime: finishRel >= 0 ? start + finishRel : 0,
        submissions,
      };
    },
  );
  return {
    contestInfo: enc.contestInfo,
    problemTags: enc.problemTags,
    totalParticipants: enc.totalParticipants,
    fetchedAt: enc.fetchedAt,
    isExact: true,
    participants,
  };
}

export function serializeDataset(ds: ContestDataset): Buffer {
  return gzipSync(Buffer.from(JSON.stringify(encodeDataset(ds)), "utf-8"), {
    level: 9,
  });
}

/** Accepts the compact v2 form or the legacy verbose JSON form. */
export function deserializeDataset(buf: Buffer): ContestDataset {
  const parsed = JSON.parse(gunzipSync(buf).toString("utf-8"));
  if (parsed && parsed.v === CODEC_VERSION) return decodeDataset(parsed);
  return { ...(parsed as ContestDataset), isExact: true };
}

export function summarize(slug: string, ds: ContestDataset): ContestSummary {
  const { contestInfo, participants } = ds;
  const solveCounts = contestInfo.questions.map(() => 0);
  const qIndex = new Map(
    contestInfo.questions.map((q, i) => [q.questionId, i]),
  );
  let akCount = 0;
  for (const p of participants) {
    let solved = 0;
    for (const s of p.submissions) {
      const qi = qIndex.get(s.problemSlug);
      if (qi !== undefined && s.status === 10) {
        solveCounts[qi]++;
        solved++;
      }
    }
    if (solved === contestInfo.questions.length) akCount++;
  }
  const top = participants.reduce<Participant | null>(
    (best, p) => (best === null || p.rank < best.rank ? p : best),
    null,
  );
  return {
    slug,
    title: contestInfo.title,
    startTime: contestInfo.startTime,
    duration: contestInfo.duration,
    totalParticipants: ds.totalParticipants,
    questions: contestInfo.questions,
    fetchedAt: ds.fetchedAt,
    solveCounts,
    akCount,
    winner:
      top && top.finishTime > 0
        ? {
            username: top.username,
            finishSeconds: top.finishTime - contestInfo.startTime,
          }
        : null,
  };
}
