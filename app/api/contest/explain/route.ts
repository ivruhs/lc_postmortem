// app/api/contest/explain/route.ts
//
// Generates an AI-powered post-contest debrief using Google Gemini (free tier).
// Falls back gracefully — the client-side CoachSection shows deterministic
// insights if this endpoint returns an error.

import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

interface ExplainRequestBody {
  username: string;
  slug: string;
  isExact: boolean;
  facts: {
    rank: number;
    totalParticipants: number;
    percentile: number;
    solved: number;
    totalQuestions: number;
    wrongAttempts: number;
    weaknesses: string[];
    fallbackInsights: string[];
  };
}

interface AiSummary {
  headline: string;
  bullets: string[];
}

function isValidSummary(v: unknown): v is AiSummary {
  if (!v || typeof v !== "object") return false;
  const candidate = v as Partial<AiSummary>;
  return (
    typeof candidate.headline === "string" &&
    Array.isArray(candidate.bullets) &&
    candidate.bullets.length > 0 &&
    candidate.bullets.every((b) => typeof b === "string")
  );
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ExplainRequestBody;

    if (!body?.username || !body?.slug || !body?.facts) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "ai_unavailable" }, { status: 503 });
    }

    // Initialize the official SDK
    const ai = new GoogleGenAI({ apiKey: apiKey });

    // ── Build a clear, structured prompt for Gemini ──────────────────────────
    const systemInstruction =
      "You are a factual contest performance analyst for LeetCode contests. " +
      "Only use the facts provided. Never hallucinate or invent numbers. " +
      "Be analytical and actionable. Be concise.";

    const userPrompt = `Generate a concise post-contest debrief for this LeetCode contest performance.

**User**: ${body.username}
**Contest**: ${body.slug}
**Data source**: ${body.isExact ? "Exact (fully indexed)" : "Sampled (approximate)"}

**Performance data**:
- Rank: #${body.facts.rank} out of ${body.facts.totalParticipants.toLocaleString()} (Top ${body.facts.percentile}%)
- Solved: ${body.facts.solved} / ${body.facts.totalQuestions} problems
- Wrong Attempts: ${body.facts.wrongAttempts} (each adds 5-min penalty)
- Weak topics: ${body.facts.weaknesses.length > 0 ? body.facts.weaknesses.join(", ") : "None identified"}

**Pre-computed insights (for reference, do not just repeat these)**:
${body.facts.fallbackInsights.map((i, idx) => `${idx + 1}. ${i}`).join("\n")}

**Instructions**:
- Write a one-sentence headline summarizing the performance.
- Write 3 to 5 bullet-point insights (each bullet ≤ 150 characters).
- Focus on actionable takeaways the user can act on.
- Do NOT repeat the pre-computed insights verbatim; synthesize and add value.

**You MUST respond with ONLY valid JSON** in this exact shape:
{"headline": "string", "bullets": ["string", "string", ...]}`;

    // ── Call Gemini API via SDK (Optimized for Free Tier) ────────────────────

    const response = await ai.models.generateContent({
      // Using Flash-Lite for the most generous free tier rate limits
      model: "gemini-2.0-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.2,
        maxOutputTokens: 512,
        // Enforce JSON return type natively via config
        responseMimeType: "application/json",
      }
    });

    const rawText = response.text;

    if (!rawText) {
      console.error("Gemini returned no text content");
      return NextResponse.json({ error: "ai_failed" }, { status: 502 });
    }

    let parsed: unknown;
    try {
      // The SDK + responseMimeType guarantees clean JSON output without markdown
      parsed = JSON.parse(rawText.trim());
    } catch {
      console.error("Failed to parse Gemini JSON:", rawText.slice(0, 500));
      return NextResponse.json({ error: "ai_failed" }, { status: 502 });
    }

    if (!isValidSummary(parsed)) {
      console.error("Invalid summary shape from Gemini:", parsed);
      return NextResponse.json({ error: "ai_failed" }, { status: 502 });
    }

    return NextResponse.json({ summary: parsed });
  } catch (err) {
    console.error("Explain route error:", err);
    return NextResponse.json({ error: "ai_failed" }, { status: 500 });
  }
}