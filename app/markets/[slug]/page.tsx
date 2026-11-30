import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HubPage } from "@/components/seo/HubPage";
import { MARKET_HUBS } from "@/lib/seo/catalog";
import { SITE_URL, allTickers, dataEnd, koDate } from "@/lib/seo/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return MARKET_HUBS.map((h) => ({ slug: h.slug }));
}

type Props = { params: { slug: string } };

function find(slug: string) {
  const hub = MARKET_HUBS.find((h) => h.slug === slug);
  if (!hub) return null;
  return { hub, tickers: allTickers().filter((t) => hub.categories.includes(t.category)) };
}

export function generateMetadata({ params }: Props): Metadata {
  const f = find(params.slug);
  if (!f) return {};
  const title = `${f.hub.title} 수익률 순위 — 10년 연평균·최대낙폭 비교`;
  const description = `${f.hub.intro} ${f.tickers.length}개 종목의 1·3·5·10년 수익률을 ${koDate(dataEnd)} 기준으로 정리했습니다.`;
  return { title, description, alternates: { canonical: `/markets/${f.hub.slug}` }, openGraph: { title, description, url: `${SITE_URL}/markets/${f.hub.slug}` } };
}

export default function Page({ params }: Props) {
  const f = find(params.slug);
  if (!f) notFound();
  return <HubPage title={f.hub.title} intro={f.hub.intro} href={`/markets/${f.hub.slug}`} tickers={f.tickers} crumbLabel={f.hub.title} />;
}
