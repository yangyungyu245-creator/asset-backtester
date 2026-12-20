import type { Metadata } from "next";
import Script from "next/script";
import { SITE_NAME, SITE_NAME_EN, SITE_URL } from "@/lib/site";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { FontLoader } from "@/components/layout/FontLoader";

/** 홈과, 설명을 따로 두지 않은 페이지의 기본 설명. 검색 결과·공유 카드에 같은 문장이 나가도록 한 곳에 둔다. */
const SITE_DESCRIPTION = `${SITE_NAME}(${SITE_NAME_EN})은 은퇴에 필요한 자산을 셈하는 파이어족 계산기와 실제 시장 데이터 기반 백테스트, 종목별 과거 수익률을 무료로 제공하는 투자 계산 사이트입니다.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} — 과거로 검증하는 투자 백테스트`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    SITE_NAME,
    SITE_NAME_EN,
    "FIRE족",
    "파이어족 계산기",
    "조기은퇴 계산기",
    "자산 시뮬레이션",
    "복리 계산기",
    "주식 백테스트",
    "적립식 투자",
    "DCA 시뮬레이션",
  ],
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    type: "website",
    locale: "ko_KR",
    siteName: SITE_NAME,
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  robots: "index, follow",
  // Search Console / 네이버 서치어드바이저 소유 확인. Vercel 환경변수에 값만 넣으면 된다.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION
      ? { "naver-site-verification": process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION }
      : undefined,
  },
};

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="light" suppressHydrationWarning>
      <head>
        {/* Pretendard: 쓰인 글자만 받는 dynamic subset (첫 화면 수십 KB) */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        {/* 저장된 테마를 첫 그림 전에 적용한다. 기본은 밝은 유리.
            Pretendard를 이미 받아 둔 브라우저면 첫 그림부터 Pretendard(html.pf). components/layout/FontLoader.tsx */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('theme')==='dark'){document.documentElement.classList.remove('light');document.documentElement.classList.add('dark')}}catch(e){}try{if(localStorage.getItem('pf')==='1')document.documentElement.classList.add('pf')}catch(e){}",
          }}
        />
        {/* 화면 가장자리에 고정된 색 번짐 한 장. 본문 카드 뒤가 아니라 가장자리에 둔다 */}
        <div className="glass-backdrop" aria-hidden />
        <div className="flex min-h-screen flex-col">
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
          <Footer />
        </div>
        <FontLoader />
        <Analytics />
        <SpeedInsights />
        {ADSENSE_CLIENT ? (
          <Script
            id="adsense"
            async
            strategy="afterInteractive"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          />
        ) : null}
      </body>
    </html>
  );
}
