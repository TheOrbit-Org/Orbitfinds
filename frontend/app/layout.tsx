import type { Metadata } from "next";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { PRODUCT_NAME, PRODUCT_TAGLINE } from "@/lib/config";
import "./globals.css";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://orbitfinds.theorbit.in").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: PRODUCT_NAME,
  title: {
    default: `${PRODUCT_NAME} — Open-Source Repo Search Engine & Free Tools Directory`,
    template: `%s | ${PRODUCT_NAME}`,
  },
  description:
    "Search 475+ verified open-source repositories, GitHub tools, local AI models, public APIs, and self-hosted alternatives by plain-language intent. Orbit Finds is a fast, licence-checked repo search engine updated daily.",
  keywords: [
    "Orbit Finds",
    "repo search engine",
    "repository search engine",
    "open source search engine",
    "GitHub repo search",
    "find open source repos",
    "open source software directory",
    "open source alternatives",
    "alternative finder",
    "free developer tools",
    "self-hosted software",
    "local AI models",
    "free APIs",
    "free domains",
    "gaming open source tools",
    "privacy tools",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: PRODUCT_NAME,
    title: `${PRODUCT_NAME} — Open-Source Repo Search Engine & Free Tools Directory`,
    description:
      "Search 475+ verified open-source repositories, GitHub tools, local AI models, public APIs, and self-hosted alternatives by plain-language intent.",
    url: APP_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: `${PRODUCT_NAME} — Open-Source Repo Search Engine & Free Tools Directory`,
    description:
      "Search 475+ verified open-source repositories, GitHub tools, local AI models, public APIs, and self-hosted alternatives by plain-language intent.",
  },
  alternates: {
    canonical: "/",
  },
};

const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: PRODUCT_NAME,
      alternateName: ["OrbitFinds", "Orbit Finds Repo Search Engine", "Orbit Discovery"],
      url: APP_URL,
      description:
        "Open-source repository search engine for discovering verified GitHub repos, local AI tools, public APIs, self-hosted software, and free developer resources by intent.",
      inLanguage: "en",
      potentialAction: {
        "@type": "SearchAction",
        target: `${APP_URL}/discover?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "WebApplication",
      name: PRODUCT_NAME,
      url: APP_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      description:
        "Intent-based open-source repository search engine with licence verification, caution auditing, and daily GitHub Trending sync.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
    {
      "@type": "Organization",
      name: PRODUCT_NAME,
      url: APP_URL,
      parentOrganization: {
        "@type": "Organization",
        name: "Orbit",
        url: "https://theorbit.in",
      },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth">
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="Orbit Finds LLM Guide" />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
        />
        <ThemeProvider>
          <AuthProvider>
            <MotionProvider>{children}</MotionProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
