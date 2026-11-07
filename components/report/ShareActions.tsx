"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ShareActions({ slug, username }: { slug: string; username: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [rival, setRival] = useState("");
  const base = `/contest/${slug}/u/${encodeURIComponent(username)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + base);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <form
        className="flex min-w-0 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!rival.trim()) return;
          router.push(`/contest/${slug}/compare?user1=${encodeURIComponent(username)}&user2=${encodeURIComponent(rival.trim())}`);
        }}
      >
        <label htmlFor="rival" className="sr-only">Compare with username</label>
        <input
          id="rival"
          className="field h-10 min-w-0 font-mono text-sm sm:w-48"
          placeholder="compare with…"
          value={rival}
          onChange={(e) => setRival(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="btn btn-ghost" disabled={!rival.trim()}>vs</button>
      </form>
      <div className="flex gap-2">
        <button type="button" onClick={copy} className="btn btn-ghost flex-1 sm:flex-none">
          {copied ? "Link copied ✓" : "Copy link"}
        </button>
        <a href={`${base}/opengraph-image`} download={`postmortem-${slug}-${username}.png`} className="btn btn-ghost flex-1 sm:flex-none">
          Share card ↓
        </a>
      </div>
    </div>
  );
}
