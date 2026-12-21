import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

function baseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl()),
  title: {
    default: "LeanTokens — Find the fat in your LLM bill",
    template: "%s — LeanTokens",
  },
  description:
    "A free, defensible LLM cost audit. Describe your workload in plain English and get cheaper models, prompt caching, batch pricing and routing savings — with cited list prices.",
  applicationName: "LeanTokens",
  keywords: [
    "LLM cost calculator",
    "AI API cost audit",
    "prompt caching",
    "batch API",
    "Meterline",
  ],
  openGraph: {
    type: "website",
    siteName: "LeanTokens",
    title: "LeanTokens — Find the fat in your LLM bill",
    description:
      "Describe your LLM workload. Get a line-by-line cost audit with cheaper models, caching, batch pricing and routing — in about a minute.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "LeanTokens — Find the fat in your LLM bill",
    description:
      "Free LLM cost audit: current spend, optimised spend and annual savings, with every price cited.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d1e18",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${dmSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
