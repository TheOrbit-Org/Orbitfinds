import type { MetadataRoute } from "next";

const PUBLIC_ALLOW = [
  "/",
  "/discover",
  "/project/",
  "/submit",
  "/about",
  "/verification",
  "/terms",
  "/privacy",
  "/contact",
  "/llms.txt",
  "/sitemap.xml",
];

const PRIVATE_DISALLOW = [
  "/dashboard/",
  "/admin/",
  "/auth/",
  "/login",
  "/signup",
  "/register",
  "/verify",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
];

const AI_AGENTS = [
  "OAI-SearchBot",
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "DuckAssistBot",
  "Amazonbot",
];

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://orbitfinds.theorbit.in").replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      ...AI_AGENTS.map((agent) => ({
        userAgent: agent,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      })),
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
