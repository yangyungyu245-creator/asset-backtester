import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./demo.css";

/** 디자인 시안은 검색에 잡히지 않게 한다. 사이트맵(app/sitemap.ts)에도 넣지 않는다. */
export const metadata: Metadata = {
  title: "디자인 시안",
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: ReactNode }) {
  return children;
}
