import type { Metadata, Viewport } from "next";
import { Archivo, Caveat, Courier_Prime, Public_Sans } from "next/font/google";
import SiteHeader from "@/components/ui/SiteHeader";
import SiteFooter from "@/components/ui/SiteFooter";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"], display: "swap" });
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public", display: "swap" });
const courier = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-courier", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap" });

// Absolute base for share images: explicit setting → Vercel production → Vercel
// preview → whatever port this server runs on.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`);

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Post-Mortem — find out what killed your LeetCode rank",
    template: "%s · Post-Mortem",
  },
  description:
    "A full autopsy of any LeetCode weekly or biweekly contest: minute-by-minute vital signs, the exact cause of death, resuscitation scenarios and side-by-side comparisons — built from the complete leaderboard.",
  openGraph: { type: "website", siteName: "Post-Mortem" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f2ece0", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${publicSans.variable} ${courier.variable} ${caveat.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 btn btn-primary">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
