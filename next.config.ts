import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // got-scraping uses dynamic requires; keep it out of the bundle.
  serverExternalPackages: ["got-scraping"],
  // Contest snapshots are read from disk at runtime — ship them with every function.
  outputFileTracingIncludes: {
    "/**": ["./data/contests/**"],
  },
  poweredByHeader: false,
  // Old links were /contest/:slug?username=… — keep them working.
  async redirects() {
    return [
      {
        source: "/contest/:slug",
        has: [{ type: "query", key: "username", value: "(?<user>.+)" }],
        destination: "/contest/:slug/u/:user",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
