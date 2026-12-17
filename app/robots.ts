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

// Bots that fetch one page when someone shares a link, to draw its preview card.
// They may open reports and their share images; general crawlers may not.
const LINK_PREVIEWS = [
  "LinkedInBot",
  "Twitterbot",
  "facebookexternalhit",
  "Slackbot",
  "Slackbot-LinkExpanding",
  "Discordbot",
  "WhatsApp",
  "TelegramBot",
];

// Pages that multiply without end (any pair of contestants), call LeetCode on
// every visit, or aren't pages at all.
const NEVER = ["/api/", "/admin", "/user/", "/contest/*/compare", "/contest/*/random"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: BULK_CRAWLERS, disallow: "/" },
      { userAgent: LINK_PREVIEWS, allow: "/", disallow: NEVER },
      {
        userAgent: "*",
        allow: "/",
        // Plus one report per contestant (~400,000 of them): each is rendered
        // on the server, and search engines gain nothing from crawling them all.
        // The home page, contest pages and the methodology stay indexable.
        disallow: [...NEVER, "/contest/*/u/"],
        crawlDelay: 5,
      },
    ],
  };
}
