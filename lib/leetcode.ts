// lib/leetcode.ts
const LEETCODE_GRAPHQL = "https://leetcode.com/graphql";

import { ContestInfo } from "../types";

async function fetchLeetCode<T>(
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(LEETCODE_GRAPHQL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`LeetCode GraphQL error: ${res.status}`);
  const json = await res.json();
  if (json.errors)
    throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data as T;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchRankingPage(contestSlug: string, page: number) {
  const url = `https://leetcode.com/contest/api/ranking/${contestSlug}/?pagination=${page}&region=global`;
  const { gotScraping } = await import("got-scraping");

  let retries = 3; // 👈 Try up to 3 times per page

  while (retries > 0) {
    try {
      const response = await gotScraping.get(url, {
        responseType: "json",
        headers: {
          Referer: `https://leetcode.com/contest/${contestSlug}/ranking/`,
          Accept: "application/json, text/javascript, */*; q=0.01",
          "X-Requested-With": "XMLHttpRequest",
          Cookie: "LEETCODE_SESSION=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9;",
        },
      });

      const data = response.body as any;

      // 1. SAFETY CHECK: If Cloudflare intercepts, throw an error to trigger a retry!
      if (!data || !data.total_rank) {
        throw new Error(
          `403/429: Invalid response from LeetCode. Cloudflare WAF or Rate Limit hit.`,
        );
      }

      // 2. PARSE THE DATA
      const participants = data.total_rank.map((user: any, index: number) => {
        const rawSubmissions = data.submissions[index] || {};
        const submissions = Object.keys(rawSubmissions).map((questionId) => ({
          problemSlug: questionId,
          status: rawSubmissions[questionId].status,
          timestamp: rawSubmissions[questionId].date,
          failCount: rawSubmissions[questionId].fail_count,
        }));
        return {
          rank: user.rank,
          username: user.username,
          score: user.score,
          finishTime: user.finish_time,
          submissions,
        };
      });

      // 3. SUCCESS: Return the parsed data (This safely exits the while loop and function)
      return { totalParticipants: data.user_num, participants };
    } catch (error: any) {
      retries--;
      console.log(
        `⚠️ Connection dropped/blocked on page ${page}. Retries left: ${retries}`,
      );

      if (retries === 0) {
        console.error(`❌ Failed to fetch page ${page} after 3 attempts.`);
        throw error; // If we fail 3 times, then we actually crash
      }

      // Wait 5 seconds before trying again to let the connection recover
      await delay(5000);
    }
  }
}

export async function fetchContestInfo(
  contestSlug: string,
): Promise<ContestInfo> {
  const query = `
    query getContest($contestSlug: String!) {
      contest(titleSlug: $contestSlug) {
        title startTime duration
        questions { title titleSlug credit questionId }
      }
    }
  `;
  const data = await fetchLeetCode<{ contest: ContestInfo }>(query, {
    contestSlug,
  });
  return data.contest;
}

export async function fetchProblemTags(titleSlug: string) {
  const query = `
    query getProblem($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        topicTags { name slug }
        difficulty
      }
    }
  `;
  const data = await fetchLeetCode<any>(query, { titleSlug });
  return data.question;
}

export async function fetchUserContestHistory(username: string) {
  const query = `
    query userContestHistory($username: String!) {
      userContestRankingHistory(username: $username) {
        attended 
        rating 
        ranking
        problemsSolved
        totalProblems
        finishTimeInSeconds
        trendDirection
        contest { 
          title 
          startTime 
        }
      }
    }
  `;
  const data = await fetchLeetCode<any>(query, { username });
  return data.userContestRankingHistory;
}

// Fetch tags for all 4 contest problems in parallel
export async function fetchAllProblemTags(questions: ContestInfo["questions"]) {
  const tags = await Promise.all(
    questions.map((q) => fetchProblemTags(q.titleSlug)),
  );
  return Object.fromEntries(questions.map((q, i) => [q.questionId, tags[i]]));
}
