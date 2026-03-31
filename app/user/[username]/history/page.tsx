// app/user/[username]/history/page.tsx
// Feature 4.9 — Historical Contest Dashboard
// Server component: fetches history from our API, renders HistoricalDashboard.

import { redirect } from "next/navigation";
import { HistoryPayload } from "@/app/api/user/[username]/history/route";
import HistoricalDashboard from "@/components/HistoricalDashboard";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ username: string }>;
}

async function fetchHistory(username: string): Promise<HistoryPayload | null> {
  try {
    // Use absolute URL for server-side fetch in Next.js
    const baseUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

    const res = await fetch(
      `${baseUrl}/api/user/${encodeURIComponent(username)}/history`,
      { next: { revalidate: 1800 } }, // 30 min ISR
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function HistoryPage({ params }: Props) {
  const { username } = await params;
  if (!username) redirect("/");

  const history = await fetchHistory(username);

  if (!history || history.entries.length === 0) {
    return (
      <main className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
        <div className="card text-center py-12 max-w-md">
          <p className="text-3xl mb-4">📭</p>
          <p
            className="font-serif text-lg font-semibold mb-2"
          >
            {history === null
              ? "Couldn\u0027t load contest history"
              : `No contests found`}
          </p>
          <p
            className="text-sm mb-6"
            style={{ color: "var(--text-2)" }}
          >
            {history === null
              ? "The LeetCode API might be temporarily unavailable. Try again in a minute."
              : `User "${username}" hasn\u0027t participated in any rated contests yet.`}
          </p>
          <a href="/" className="btn-ghost">
            ← Back to home
          </a>
        </div>
      </main>
    );
  }

  return <HistoricalDashboard payload={history} />;
}
