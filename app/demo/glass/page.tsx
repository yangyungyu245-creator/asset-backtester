import type { Metadata } from "next";
import { buildDemoData } from "@/components/demo/data";
import { GlassDemo } from "@/components/demo/GlassDemo";

export const metadata: Metadata = {
  title: "시안 A · 글래스모피즘",
  robots: { index: false, follow: false },
};

export default function GlassDemoPage({ searchParams }: { searchParams: { theme?: string } }) {
  return <GlassDemo data={buildDemoData()} initialTheme={searchParams.theme === "dark" ? "dark" : "light"} />;
}
