import type { ReactNode } from "react";

export type LegalSection = { title: string; body: ReactNode };

/** 약관·방침 공용 틀. 읽기 편한 폭과 줄간격만 책임진다. */
export function LegalPage({ eyebrow, title, effective, intro, sections }: { eyebrow: string; title: string; effective: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <article className="mx-auto grid max-w-3xl gap-10 py-6 sm:py-12">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
        <h1 className="mt-4 text-[34px] font-medium tracking-[-0.035em] text-primary sm:text-[44px]">{title}</h1>
        <p className="mt-3 text-[13px] text-secondary">시행일 {effective}</p>
        <div className="mt-6 text-[15px] leading-7 text-secondary">{intro}</div>
      </header>
      <ol className="grid gap-8">
        {sections.map((s, i) => (
          <li key={s.title} className="border-t border-border pt-6">
            <h2 className="text-[18px] font-medium text-primary">
              <span className="mr-2 text-[12px] tabular-nums tracking-[0.2em] text-secondary">{String(i + 1).padStart(2, "0")}</span>
              {s.title}
            </h2>
            <div className="mt-3 grid gap-2 text-[15px] leading-7 text-secondary [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-medium [&_strong]:text-primary">{s.body}</div>
          </li>
        ))}
      </ol>
    </article>
  );
}
