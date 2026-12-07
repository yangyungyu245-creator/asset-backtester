"use client";

import { useEffect, useRef, useState } from "react";
import { stockDomains } from "@/lib/data/stock-logos";

export type AssetLogoType = "stock" | "etf" | "index" | "fx" | "crypto" | "other";

type AssetLogoProps = {
  symbol: string;
  name?: string;
  assetType?: AssetLogoType;
  size?: "sm" | "md" | "lg" | number;
  className?: string;
};

const LOGO_DEV_TOKEN = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN;

const sizeMap = {
  sm: 32,
  md: 40,
  lg: 56,
};

function normalizeSymbol(symbol: string) {
  const upper = symbol.trim().toUpperCase();
  return upper.replace(".", "_") === "BRK_B" ? "BRK.B" : upper;
}

function getLogoUrl(symbol: string): string | null {
  const normalized = normalizeSymbol(symbol);
  const domain = stockDomains[normalized] ?? stockDomains[symbol.trim().toUpperCase()];
  if (!domain) return null;

  if (LOGO_DEV_TOKEN) {
    const params = new URLSearchParams({
      token: LOGO_DEV_TOKEN,
      size: "80",
      retina: "true",
      format: "png",
    });

    return `https://img.logo.dev/${encodeURIComponent(domain)}?${params.toString()}`;
  }

  // Clearbit 무료 로고 API는 종료됐다. 토큰이 없으면 이니셜 배지로.
  return null;
}

// 지오메트릭 판: 도형 팔레트의 단색 면(빨강·파랑은 오름·내림 전용이라 쓰지 않는다)
const BADGE_COLORS = [
  ["#FF6B35", "#FF6B35"],
  ["#1FA971", "#1FA971"],
  ["#FFC531", "#FFC531"],
  ["#A994FF", "#A994FF"],
  ["#F2A65A", "#F2A65A"],
  ["#7FCFA9", "#7FCFA9"],
] as const;

function getHashColor(symbol: string) {
  const hash = symbol
    .trim()
    .toUpperCase()
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return BADGE_COLORS[hash % BADGE_COLORS.length];
}

function getBadgeText(symbol: string): string {
  const upper = symbol.trim().toUpperCase();

  if (upper.startsWith("^")) {
    const map: Record<string, string> = {
      "^GSPC": "SP",
      "^IXIC": "NQ",
      "^DJI": "DJ",
      "^KS11": "KS",
      "^KQ11": "KQ",
      "^VIX": "VX",
    };
    return map[upper] || upper.slice(1, 3).toUpperCase();
  }

  if (upper.includes("=")) return upper.split("=")[0].slice(0, 2);
  if (/^\d/.test(upper)) return upper.slice(0, 2);
  return upper.slice(0, 2);
}

function resolveSize(size: AssetLogoProps["size"]) {
  return typeof size === "number" ? size : sizeMap[size ?? "md"];
}

export function AssetLogo({
  symbol,
  name,
  size = "md",
  className = "",
}: AssetLogoProps) {
  const [useFallback, setUseFallback] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const pixelSize = resolveSize(size);
  const logoUrl = getLogoUrl(symbol);

  // 하이드레이션 전에 실패한 이미지는 onError를 놓친다. 마운트 때 한 번 더 확인.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setUseFallback(true);
  }, [logoUrl]);

  if (logoUrl && !useFallback) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imgRef}
        src={logoUrl}
        alt={name || symbol}
        width={pixelSize}
        height={pixelSize}
        className={`shrink-0 border border-border-strong bg-white object-cover p-0.5 ${className}`}
        style={{ width: pixelSize, height: pixelSize, minWidth: pixelSize }}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setUseFallback(true)}
      />
    );
  }

  const [color1, color2] = getHashColor(symbol);
  // 국내·일본 종목은 숫자 코드 대신 이름 첫 글자("00" → "삼성")
  const text =
    /^\d/.test(symbol.trim()) && name && name !== symbol
      ? name.replace(/\s/g, "").slice(0, pixelSize < 30 ? 1 : 2)
      : getBadgeText(symbol);
  const fontSize = pixelSize < 32 ? 10 : pixelSize < 48 ? 12 : 14;

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-border-strong font-bold tracking-tight ${className}`}
      style={{
        width: pixelSize,
        height: pixelSize,
        minWidth: pixelSize,
        background: color1,
        color: "#141412",
        fontSize,
      }}
      aria-label={name || symbol}
      role="img"
    >
      {text}
    </div>
  );
}

export default AssetLogo;
