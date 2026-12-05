import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_URL, koDate } from "@/lib/seo/data";

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export type Crumb = { name: string; href: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const all = [{ name: "홈", href: "/" }, ...items];
  return (
    <>
      <nav aria-label="breadcrumb" className="mb-4 text-xs text-secondary">
        <ol className="flex flex-wrap items-center gap-1">
          {all.map((c, i) => (
            <li key={c.href} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden>›</span>}
              {i < all.length - 1 ? (
                <Link href={c.href} className="hover:text-primary">
                  {c.name}
                </Link>
              ) : (
                <span className="text-primary">{c.name}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            item: `${SITE_URL}${c.href === "/" ? "" : c.href}`,
          })),
        }}
      />
    </>
  );
}

export function Section({ title, children, id, aside }: { title: string; children: ReactNode; id?: string; aside?: ReactNode }) {
  return (
    <section id={id} className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Disclaimer({ dataEnd }: { dataEnd: string }) {
  return (
    <p className="rounded-xl bg-card-subtle px-4 py-3 text-xs leading-relaxed text-secondary">
      과거 성과는 미래 수익을 보장하지 않으며, 이 페이지는 투자 권유가 아닌 정보 제공을 목적으로 합니다. 데이터 기준일{" "}
      {koDate(dataEnd)} · 출처 Yahoo Finance 수정주가(배당·분할 반영) · 세금, 수수료, 환전 비용은 반영하지 않았습니다. 매주 자동 갱신됩니다.
    </p>
  );
}

/** collapsed: 답을 접어 둔 채로 시작한다(본문과 겹치는 문답을 짧게 보일 때). 답은 접혀 있어도 문서에 그대로 있고 JSON-LD와 같은 문장이다. */
export function FaqBlock({ items, collapsed = false }: { items: { q: string; a: string }[]; collapsed?: boolean }) {
  if (items.length === 0) return null;
  return (
    <>
      <div className="grid gap-3">
        {items.map((f) => (
          <details key={f.q} className="group rounded-xl bg-card-subtle px-4 py-3" open={!collapsed}>
            <summary className="cursor-pointer list-none font-semibold text-primary">
              {collapsed ? (
                <span aria-hidden className="float-right ml-3 font-normal text-secondary transition group-open:rotate-45">
                  +
                </span>
              ) : null}
              <span className="mr-1 text-brand">Q.</span>
              {f.q}
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-secondary">{f.a}</p>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
    </>
  );
}

export function Stat({ label, value, tone, sub }: { label: string; value: string; tone?: "up" | "down"; sub?: string }) {
  return (
    <div className="rounded-xl bg-card-subtle px-4 py-3">
      <p className="text-xs text-secondary">{label}</p>
      <p className={`mt-1 text-xl font-extrabold tabular-nums ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-primary"}`}>
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] text-secondary">{sub}</p> : null}
    </div>
  );
}

export function toneOf(v: number | null | undefined): "up" | "down" | undefined {
  if (v == null) return undefined;
  return v >= 0 ? "up" : "down";
}

export function CtaBox({ symbol }: { symbol: string }) {
  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
      <div>
        <p className="font-bold text-primary">내 조건으로 직접 돌려보기</p>
        <p className="mt-1 text-sm text-secondary">시작일, 적립 금액, 여러 종목 비중까지 바꿔서 백테스트할 수 있습니다. 무료.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Link href={`/asset/${encodeURIComponent(symbol)}`} className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-card-subtle">
          실시간 차트
        </Link>
        <Link href="/advanced/dates" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-page transition hover:opacity-85">
          백테스트 하기 →
        </Link>
      </div>
    </div>
  );
}
