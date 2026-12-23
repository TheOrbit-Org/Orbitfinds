import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoveryDirectory } from "@/components/discovery/DiscoveryDirectory";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";

export const metadata: Metadata = {
  title: "Discover Open-Source Software, AI Tools & Free APIs",
  description:
    "Search 475+ verified open-source tools, local AI models, public APIs, and self-hosted software by intent, technology, or licence.",
  keywords: [
    "open source alternatives",
    "free software directory",
    "self-hosted apps",
    "local AI tools",
    "free APIs",
    "developer tools",
  ],
  openGraph: {
    title: "Discover Open-Source Software, AI Tools & Free APIs",
    description:
      "Search 475+ verified open-source tools, local AI models, public APIs, and self-hosted software by intent, technology, or licence.",
    type: "website",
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
