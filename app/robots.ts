import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/api/og/"], disallow: ["/api/", "/mypage", "/saved", "/login", "/auth/"] }],
    sitemap: "https://firelife.vercel.app/sitemap.xml",
    host: "https://firelife.vercel.app",
  };
}
