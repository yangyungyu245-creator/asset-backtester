import type { Metadata } from "next";
import { buildDemoData } from "@/components/demo/data";
import { GeoDemo } from "@/components/demo/GeoDemo";

export const metadata: Metadata = {
  title: "시안 B · 지오메트릭 리믹스",
  robots: { index: false, follow: false },
};

export default function GeoDemoPage({ searchParams }: { searchParams: { theme?: string } }) {
  return <GeoDemo data={buildDemoData()} initialTheme={searchParams.theme === "dark" ? "dark" : "light"} />;
}
