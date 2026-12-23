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
    default: `${PRODUCT_NAME} — Discover Verified Open-Source & Free Tools`,
    template: `%s | ${PRODUCT_NAME}`,
  },
  description: PRODUCT_TAGLINE,
  keywords: [
    "Orbit Finds",
    "open source software directory",
    "open source alternatives",
    "free developer tools",
    "self-hosted software",
    "local AI models",
    "free APIs",
    "free domains",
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
    title: `${PRODUCT_NAME} — Discover Verified Open-Source & Free Tools`,
    description: PRODUCT_TAGLINE,
    url: APP_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: `${PRODUCT_NAME} — Discover Verified Open-Source & Free Tools`,
    description: PRODUCT_TAGLINE,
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
      url: APP_URL,
      description: PRODUCT_TAGLINE,
      potentialAction: {
        "@type": "SearchAction",
        target: `${APP_URL}/discover?q={search_term_string}`,
        "query-input": "required name=search_term_string",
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
