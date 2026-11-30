import type { Metadata } from "next";
import { HallSubmit } from "@/components/hall/HallSubmit";

export const metadata: Metadata = {
  title: "명예의 전당 출품하기",
  robots: { index: false, follow: true },
};

export default function HallNewPage() {
  return <HallSubmit />;
}
