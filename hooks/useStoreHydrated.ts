"use client";

import { useEffect, useState } from "react";
import { useSimulationStore } from "@/store/useSimulationStore";

/**
 * 새로고침 직후에는 localStorage에 저장된 시뮬레이션 설정이 아직 복원 전이다.
 * 복원 전에 "선택한 종목이 없다"고 판단해 이전 단계로 튕기는 일을 막기 위해,
 * 리다이렉트 판단은 이 값이 true가 된 뒤에만 한다. 서버 렌더에는 persist API가 없어 false로 시작한다.
 */
export function useStoreHydrated() {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (hydrated) return undefined;
    const api = useSimulationStore.persist;
    if (!api || api.hasHydrated()) {
      setHydrated(true);
      return undefined;
    }
    return api.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  return hydrated;
}
