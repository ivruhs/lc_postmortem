// types/index.ts

export interface ContestQuestion {
  title: string;
  titleSlug: string;
  credit: number;
  questionId: string;
}

export interface ContestInfo {
  title: string;
  startTime: number; // absolute Unix seconds
  duration: number; // seconds
  questions: ContestQuestion[];
}

export interface ParticipantSubmission {
  problemSlug: string; // questionId (e.g. "4230"), NOT titleSlug
  status: number; // 10 = AC (only accepted problems are stored)
  timestamp: number; // absolute Unix timestamp of the AC
  failCount: number; // wrong attempts before AC (penalty: failCount × 5 min)
}

export interface Participant {
  rank: number; // 1-based global rank
  username: string; // unique LeetCode handle (user slug)
  displayName?: string; // only stored when it differs from the handle
  score: number;
  finishTime: number; // absolute Unix timestamp INCLUDING WA penalty (meaningless when score = 0)
  submissions: ParticipantSubmission[];
}

export type ProblemTags = Record<
  string,
  { topicTags: { name: string }[]; difficulty: string }
>;

export interface ContestDataset {
  contestInfo: ContestInfo;
  participants: Participant[];
  problemTags: ProblemTags;
  totalParticipants: number;
  isExact: boolean;
  fetchedAt: number; // Unix ms
}

/** Lightweight summary used for listings — never requires decoding a dataset. */
export interface ContestSummary {
  slug: string;
  title: string;
  startTime: number;
  duration: number;
  totalParticipants: number;
  questions: ContestQuestion[];
  fetchedAt: number;
  solveCounts: number[]; // per question, same order as `questions`
  akCount: number; // solved every problem
  winner: { username: string; finishSeconds: number } | null;
}
