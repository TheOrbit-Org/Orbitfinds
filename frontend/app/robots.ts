import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://orbitfinds.theorbit.in").replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/discover", "/project/", "/submit", "/about", "/verification", "/terms", "/privacy", "/contact"],
        disallow: [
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
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
