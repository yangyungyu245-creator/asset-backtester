import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HubPage } from "@/components/seo/HubPage";
import { HUBS } from "@/lib/seo/catalog";
import { SITE_URL, dataEnd, getHub, hubTickers, koDate, ogImageUrl } from "@/lib/seo/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return HUBS.filter((h) => h.kind === "sectors").map((h) => ({ slug: h.slug }));
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const hub = getHub("sectors", params.slug);
  if (!hub) return {};
  const title = `${hub.title} 수익률 순위 — ${hub.keyword}`;
  const description = `${hub.intro} 1·3·5·10년 연평균 수익률과 최대낙폭을 ${koDate(dataEnd)} 기준으로 비교합니다.`;
  const image = ogImageUrl({ title: `${hub.title} 수익률 순위`, sub: `${hubTickers(hub).length}개 종목 · 10년 연평균·최대낙폭` });
  return {
    title,
    description,
    alternates: { canonical: `/sectors/${hub.slug}` },
    openGraph: { title, description, url: `${SITE_URL}/sectors/${hub.slug}`, images: [{ url: image, width: 1200, height: 630 }] },
  };
}

export default function Page({ params }: Props) {
  const hub = getHub("sectors", params.slug);
  if (!hub) notFound();
  return <HubPage title={hub.title} intro={hub.intro} href={`/sectors/${hub.slug}`} tickers={hubTickers(hub)} crumbLabel={hub.title} />;
}
