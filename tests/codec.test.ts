import { describe, expect, it } from "vitest";
import { deserializeDataset, serializeDataset, summarize } from "@/lib/storage/codec";
import { parseRankingPage } from "@/lib/leetcode";
import { makeDataset } from "./fixtures";

describe("dataset codec", () => {
  it("round-trips losslessly", () => {
    const ds = makeDataset(500);
    ds.participants[3].displayName = "Display Name";
    const back = deserializeDataset(serializeDataset(ds));
    expect(back.participants).toHaveLength(500);
    for (let i = 0; i < 500; i++) {
      const a = ds.participants[i];
      const b = back.participants[i];
      expect(b.username).toBe(a.username);
      expect(b.displayName).toBe(a.displayName);
      expect(b.rank).toBe(a.rank);
      expect(b.score).toBe(a.score);
      if (a.score > 0) expect(b.finishTime).toBe(a.finishTime);
      expect(b.submissions).toEqual(a.submissions);
    }
    expect(back.contestInfo).toEqual(ds.contestInfo);
  });

  it("summarizes solve counts", () => {
    const ds = makeDataset(400);
    const s = summarize("weekly-contest-999", ds);
    expect(s.solveCounts.reduce((a, b) => a + b, 0)).toBe(
      ds.participants.reduce((a, p) => a + p.submissions.length, 0),
    );
    expect(s.winner?.username).toBe(ds.participants[0].username);
  });
});

describe("parseRankingPage", () => {
  it("parses the current API shape (nested submissions, 0-based rank, user_slug)", () => {
    const page = parseRankingPage(
      {
        user_num: 60,
        total_rank: [
          {
            username: "Some Name",
            user_slug: "handle_1",
            rank: 25,
            score: 8,
            finish_time: 1000,
            submissions: { "101": { date: 900, fail_count: 1 }, "102": { date: 700, fail_count: 0 } },
          },
          { username: "plain", user_slug: "plain", rank: 26, score: 0, finish_time: 0, submissions: {} },
        ],
      },
      2,
    );
    expect(page.totalParticipants).toBe(60);
    expect(page.participants[0]).toMatchObject({ rank: 26, username: "handle_1", displayName: "Some Name", score: 8 });
    expect(page.participants[0].submissions).toHaveLength(2);
    expect(page.participants[1].displayName).toBeUndefined();
    expect(page.participants[1].rank).toBe(27);
  });

  it("parses the legacy shape and drops non-accepted entries", () => {
    const page = parseRankingPage(
      {
        user_num: 1,
        total_rank: [{ username: "old", rank: 1, score: 3, finish_time: 50 }],
        submissions: [{ "101": { date: 50, fail_count: 0, status: 10 }, "102": { date: 60, fail_count: 2, status: 11 } }],
      },
      1,
    );
    expect(page.participants[0].submissions.map((s) => s.problemSlug)).toEqual(["101"]);
  });
});
