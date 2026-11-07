// worker/index-cli.ts
//
// Usage:
//   npm run index -- weekly-contest-526 biweekly-contest-194
//   npm run index -- --latest 3            # newest N finished contests
//   npm run index -- weekly-contest-526 --redis --concurrency 4
//   npm run index -- --latest 2 --skip-existing   # only what's missing
//
// Writes gzipped snapshots to data/contests/ (commit them — the deployed app
// serves straight from these files). Pass --redis to push to Upstash instead.

import { indexContest } from "./indexer";
import { saveDataset, isValidSlug, listContests } from "../lib/storage";
import { fetchPastContests } from "../lib/leetcode";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const args = process.argv.slice(2);
  const target = args.includes("--redis") ? "redis" : "file";
  const concurrency = Number(arg("concurrency") ?? 3);
  const latest = arg("latest");

  let slugs = args.filter((a) => isValidSlug(a));
  if (latest) {
    const past = await fetchPastContests(Number(latest));
    slugs = [...slugs, ...past.map((c) => c.titleSlug)];
  }
  if (args.includes("--skip-existing")) {
    const have = new Set((await listContests()).map((c) => c.slug));
    const skipped = slugs.filter((s) => have.has(s));
    if (skipped.length) console.log(`Skipping already indexed: ${skipped.join(", ")}`);
    slugs = slugs.filter((s) => !have.has(s));
    if (slugs.length === 0) return console.log("Nothing to do.");
  }
  slugs = [...new Set(slugs)];
  if (slugs.length === 0) {
    console.error("Usage: npm run index -- <contest-slug…> | --latest N [--redis] [--concurrency N]");
    process.exit(1);
  }

  for (const slug of slugs) {
    const started = Date.now();
    let lastPct = -1;
    console.log(`\n▶ ${slug}`);
    const ds = await indexContest(slug, {
      concurrency,
      log: (m) => console.log(`  ${m}`),
      onProgress: ({ done, total }) => {
        const pct = Math.floor((done / total) * 100);
        if (pct !== lastPct && pct % 5 === 0) {
          lastPct = pct;
          const mins = ((Date.now() - started) / 60000).toFixed(1);
          console.log(`  ${pct}%  (${done}/${total} pages, ${mins} min)`);
        }
      },
    });
    const { bytes } = await saveDataset(slug, ds, target);
    console.log(
      `✔ ${slug}: ${ds.participants.length.toLocaleString()} participants → ${target} (${(bytes / 1024).toFixed(0)} KB) in ${((Date.now() - started) / 60000).toFixed(1)} min`,
    );
  }
}

main().catch((err) => {
  console.error("✖", err);
  process.exit(1);
});
