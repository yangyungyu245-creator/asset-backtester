"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { josa } from "@/lib/text/josa";
import { AdvancedStepper } from "@/components/simulator/AdvancedStepper";
import { TickerSearch } from "@/components/simulator/TickerSearch";
import { Button } from "@/components/ui/Button";
import { loadTickerIndex, type TickerMeta } from "@/lib/data/tickerIndex";
import { useSimulationStore } from "@/store/useSimulationStore";
import { useStoreHydrated } from "@/hooks/useStoreHydrated";

export default function AdvancedTickersPage() {
  const router = useRouter();
  const [assetSymbol, setAssetSymbol] = useState("");
  const {
    startDate,
    selectedTickers,
    addTicker,
    removeTicker,
  } = useSimulationStore();
  const [tickers, setTickers] = useState<TickerMeta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const hydrated = useStoreHydrated();

  useEffect(() => {
    if (!hydrated) return;
    if (!startDate) {
      router.replace("/advanced/dates");
      return;
    }

    loadTickerIndex()
      .then((data) => setTickers(data))
      .catch((indexError: unknown) => {
        setError(
          indexError instanceof Error
            ? indexError.message
            : "종목 인덱스를 불러오지 못했습니다.",
        );
      })
      .finally(() => setLoading(false));
  }, [hydrated, router, startDate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryAsset = params.get("asset")?.trim().toUpperCase() ?? "";
    const pendingAsset = window.sessionStorage.getItem("firelife.pendingAsset")?.trim().toUpperCase() ?? "";
    setAssetSymbol(queryAsset || pendingAsset);
  }, []);

  useEffect(() => {
    const pending =
      assetSymbol ||
      (typeof window !== "undefined"
        ? window.sessionStorage.getItem("firelife.pendingAsset") ?? ""
        : "");
    if (!pending) return;
    addTicker(pending);
    window.sessionStorage.removeItem("firelife.pendingAsset");
  }, [addTicker, assetSymbol]);

  return (
    <section className="py-4 sm:py-8">
      <AdvancedStepper currentStep={2} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-secondary">Step 2 · Assets</p>
          <h1 className="mt-3 text-[34px] font-medium tracking-[-0.035em] text-primary sm:text-[44px]">
            무엇에 투자할까요?
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-secondary">
            시작일({startDate}) 이전에 상장된 종목만 고를 수 있어요.
          </p>
          {assetSymbol ? (
            <p className="mt-2 text-sm font-bold text-brand">
              {josa(assetSymbol, "이", "가")} 자동으로 추가되었습니다.
            </p>
          ) : null}
        </div>
        <Link
          href="/advanced/dates"
          className="shrink-0 rounded-full border border-border-strong px-4 py-2 text-[13px] font-medium text-primary transition hover:bg-card-subtle"
        >
          기간 바꾸기
        </Link>
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="rounded-2xl border border-border bg-card p-5 text-sm text-secondary shadow-subtle">
            종목 인덱스를 불러오는 중입니다.
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-up-bg p-5 text-sm text-up">
            {error}
          </div>
        ) : (
          <TickerSearch
            tickers={tickers}
            startDate={startDate}
            selectedTickers={selectedTickers}
            onAdd={addTicker}
            onRemove={removeTicker}
          />
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Button asChild href="/advanced/dates" variant="ghost" size="lg">
          ← 이전
        </Button>
        <Button
          type="button"
          size="lg"
          disabled={selectedTickers.length < 1}
          onClick={() => router.push("/advanced/setup")}
        >
          금액·비중 정하기 →
        </Button>
      </div>
    </section>
  );
}
