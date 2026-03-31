// types/index.ts

export interface ContestInfo {
  title: string;
  startTime: number;
  duration: number;
  questions: {
    title: string;
    titleSlug: string;
    credit: number;
    questionId: string;
  }[];
}

export interface ParticipantSubmission {
  problemSlug: string; // questionId (e.g. "4230"), NOT titleSlug
  status: number; // 10 = AC
  timestamp: number; // absolute Unix timestamp
  failCount: number; // WAs before AC (used for penalty: failCount × 5 min)
}

export interface Participant {
  rank: number;
  username: string;
  score: number;
  finishTime: number; // absolute Unix timestamp INCLUDING WA penalty
  submissions: ParticipantSubmission[];
}

// Populated by detectScoreTiers during sampling.
// Each tier = a contiguous page range sharing the same final score.
export interface ScoreTier {
  score: number;
  startPage: number;
  endPage: number;
  totalUsers: number; // (endPage - startPage + 1) * 25 — full contest population in this tier
}

export interface ContestDataset {
  contestInfo: ContestInfo;
  participants: Participant[];
  problemTags: Record<
    string,
    { topicTags: { name: string }[]; difficulty: string }
  >;
  totalParticipants: number;
  isExact: boolean;
  fetchedAt: number;
  scoreTiers?: ScoreTier[]; // only present for sampled datasets
}

export type ContestStatus = "indexing" | "ready" | "sampled";
