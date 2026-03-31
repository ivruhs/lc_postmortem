import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The modern Next.js way to handle packages with dynamic requires.
  // This tells Turbopack/Webpack not to bundle these specific libraries.
  serverExternalPackages: ["got-scraping", "tough-cookie"],

  // API routes on Vercel Pro can run up to 60 seconds.
  // The analyze route may need this for large exact datasets.
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
