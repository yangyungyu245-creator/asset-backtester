import type { MetadataRoute } from "next";
import { HUBS, MARKET_HUBS } from "@/lib/seo/catalog";
import { allPairSlugs, allTickers, dataEnd, hubHref, isIndexable } from "@/lib/seo/data";

import { SITE_URL } from "@/lib/site";
import { STRATEGIES } from "@/lib/strategies/catalog";

const baseUrl = SITE_URL;

/**
 * 한 파일에 약 2,300개. 사이트맵 한 개 한도(50,000개)보다 훨씬 작아서 쪼개지 않는다.
 * lastModified는 데이터 기준일 — 매주 크론이 데이터를 바꾸면 같이 바뀐다.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(`${dataEnd}T00:00:00Z`);
  const now = new Date();
  const staticRoutes = ["", "/simple", "/advanced/dates", "/fire", "/news/movers", "/calendar", "/lab", "/lab/after-tax", "/lab/rolling", "/lab/retire", "/lab/overlap", "/lab/factors", "/lab/strategy", "/tools/youth-leap", "/tools/tax-accounts", "/tools/bond", "/tools/real-estate", "/methodology", "/request", "/about", "/terms", "/privacy"].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.6,
  }));

  const hubs = ["/stocks", "/compare", "/hall", "/board", "/strategies", ...STRATEGIES.map((s) => `/strategies/${s.slug}`), ...HUBS.map(hubHref), ...MARKET_HUBS.map((m) => `/markets/${m.slug}`)].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: updated,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const stocks = allTickers()
    .filter(isIndexable)
    .map((t) => ({
      url: `${baseUrl}/stocks/${t.slug}`,
      lastModified: updated,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const pairs = allPairSlugs().map((p) => ({
    url: `${baseUrl}/compare/${p}`,
    lastModified: updated,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...hubs, ...stocks, ...pairs];
}
