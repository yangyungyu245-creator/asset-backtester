"use client";

import { useEffect } from "react";
import { ANALYZING_MS, AnalyzingScreen } from "@/components/simulator/AnalyzingScreen";

type LoadingScreenProps = {
  onDone: () => void;
};

export function LoadingScreen({ onDone }: LoadingScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, ANALYZING_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return <AnalyzingScreen />;
}
