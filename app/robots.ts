import type { MetadataRoute } from "next";

// Crawlers that harvest pages for AI training or SEO databases. They bring no
// visitors to a site like this, and every page here is rendered by a function
// that counts against the free plan's CPU allowance.
const BULK_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "FacebookBot",
  "cohere-ai",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Timpibot",
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "DataForSeoBot",
  "PetalBot",
  "BLEXBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: BULK_CRAWLERS, disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        // Pages that multiply without end (any pair of contestants), call
        // LeetCode on every visit, or aren't pages at all. Reports and their
        // share images stay crawlable so links unfurl on X / LinkedIn / Slack.
        disallow: ["/api/", "/admin", "/user/", "/contest/*/compare", "/contest/*/random"],
        crawlDelay: 5,
      },
    ],
  };
}
