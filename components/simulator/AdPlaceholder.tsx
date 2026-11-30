import { AdSlot } from "@/components/seo/AdSlot";

/**
 * 예전 "[ 광고 영역 ]" 자리표시. 실제 사용자에게 그대로 보여서 미완성처럼 보였다.
 * 이제 애드센스 환경변수가 있을 때만 광고를 그리고, 없으면 아무것도 그리지 않는다.
 */
export function AdPlaceholder() {
  return <AdSlot />;
}
