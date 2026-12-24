import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoveryDirectory } from "@/components/discovery/DiscoveryDirectory";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";

export const metadata: Metadata = {
  title: "Open-Source Repo Search Engine — Browse Software, AI Tools & Free APIs",
  description:
    "Search 475+ verified GitHub repositories, open-source alternatives, local AI models, public APIs, and self-hosted software by plain-language intent, category, or licence.",
  keywords: [
    "repo search engine",
    "open source search engine",
    "GitHub repository finder",
    "open source alternatives",
    "free software directory",
    "self-hosted apps",
    "local AI tools",
    "free APIs",
    "developer tools",
    "gaming open source",
  ],
  openGraph: {
    title: "Open-Source Repo Search Engine — Orbit Finds",
    description:
      "Search 475+ verified GitHub repositories, open-source alternatives, local AI models, public APIs, and self-hosted software by plain-language intent.",
    type: "website",
    url: "/discover",
  },
  twitter: {
    card: "summary_large_image",
    title: "Open-Source Repo Search Engine — Orbit Finds",
    description:
      "Search 475+ verified GitHub repositories, open-source alternatives, local AI models, public APIs, and self-hosted software.",
  },
  alternates: { canonical: "/discover" },
};

export default function DiscoverPage() {
  return (
    <div style={{ position: "relative", overflowX: "hidden", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <div className="ambient-glow ambient-glow-orange" />
      <div className="ambient-glow ambient-glow-violet" />
      <MarketingNavbar />
      <div className="mkt-container" style={{ flex: 1, width: "100%", paddingTop: "32px", paddingBottom: "72px" }}>
        <Suspense fallback={<div style={{ padding: "40px 0", color: "var(--text-2)" }}>Loading directory...</div>}>
          <DiscoveryDirectory compactHero />
        </Suspense>
      </div>
      <MarketingFooter />
    </div>
  );
}
