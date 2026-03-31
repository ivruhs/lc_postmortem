// lib/pacing.ts
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function pacedFetch<T>(
  fn: () => Promise<T>,
  baseDelayMs = 1000,
): Promise<T> {
  const jitter = Math.random() * 300; // +0 to 300ms random
  await sleep(baseDelayMs + jitter);
  return fn();
}
