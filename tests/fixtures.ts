import { ContestDataset, Participant } from "@/types";

export const START = 1_700_000_000;

/** Mulberry32 — tiny deterministic PRNG so tests are reproducible. */
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const QUESTIONS = [
  { title: "Easy One", titleSlug: "easy-one", credit: 3, questionId: "101" },
  { title: "Medium Two", titleSlug: "medium-two", credit: 4, questionId: "102" },
  { title: "Medium Three", titleSlug: "medium-three", credit: 5, questionId: "103" },
  { title: "Hard Four", titleSlug: "hard-four", credit: 6, questionId: "104" },
];

/** LeetCode ordering: score desc, then effective finish asc. */
export function leetcodeOrder(a: Participant, b: Participant) {
  if (b.score !== a.score) return b.score - a.score;
  return a.finishTime - b.finishTime;
}

export function makeDataset(n: number, seed = 7): ContestDataset {
  const rand = rng(seed);
  const solveProb = [0.95, 0.6, 0.3, 0.08];
  const participants: Participant[] = [];
  for (let i = 0; i < n; i++) {
    const submissions = [];
    let score = 0;
    let last = 0;
    let fails = 0;
    for (let q = 0; q < 4; q++) {
      if (rand() > solveProb[q]) continue;
      const raw = Math.floor(60 + rand() * 5300);
      const f = rand() < 0.25 ? Math.floor(rand() * 3) + 1 : 0;
      submissions.push({ problemSlug: QUESTIONS[q].questionId, status: 10, timestamp: START + raw, failCount: f });
      score += QUESTIONS[q].credit;
      last = Math.max(last, raw);
      fails += f;
    }
    participants.push({
      rank: 0,
      username: `user_${i}`,
      score,
      finishTime: score > 0 ? START + last + fails * 300 : START,
      submissions,
    });
  }
  participants.sort(leetcodeOrder).forEach((p, i) => (p.rank = i + 1));
  return {
    contestInfo: { title: "Weekly Contest 999", startTime: START, duration: 5400, questions: QUESTIONS },
    participants,
    problemTags: Object.fromEntries(
      QUESTIONS.map((q, i) => [q.questionId, { topicTags: [{ name: ["Array", "Greedy", "Graph", "Dynamic Programming"][i] }], difficulty: ["Easy", "Medium", "Medium", "Hard"][i] }]),
    ),
    totalParticipants: n,
    isExact: true,
    fetchedAt: 1,
  };
}
