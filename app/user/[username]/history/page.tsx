// app/user/[username]/history/page.tsx
// Feature 4.9 — Historical Contest Dashboard
// Server component: calls getUserHistory() directly (no HTTP self-fetch).

import { redirect } from "next/navigation";
import { getUserHistory } from "@/lib/historyUtils";
import HistoricalDashboard from "@/components/HistoricalDashboard";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ username: string }>;
}

export default async function HistoryPage({ params }: Props) {
  const { username } = await params;
  if (!username) redirect("/");

  const history = await getUserHistory(username);

  if (!history || history.entries.length === 0) {
    return (
      <main className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
        <div className="card text-center py-12 max-w-md">
          <p className="text-3xl mb-4">📭</p>
          <p className="font-serif text-lg font-semibold mb-2">
            {history === null
              ? "Couldn't load contest history"
              : `No contests found`}
          </p>
          <p className="text-sm mb-6" style={{ color: "var(--text-2)" }}>
            {history === null
              ? "The LeetCode API might be temporarily unavailable. Try again in a minute."
              : `User "${username}" hasn't participated in any rated contests yet.`}
          </p>
          <Link href="/" className="btn-ghost">
            ← Back to home
          </Link>
        </div>
      </main>
    );
  }

  return <HistoricalDashboard payload={history} />;
}
