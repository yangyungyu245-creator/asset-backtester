/** @type {import('next').NextConfig} */

// 예전 주소(firelife.vercel.app)로 들어오면 같은 경로의 새 도메인으로 영구 이동.
// 검색엔진 소유 확인 파일(google…html, naver…html)은 예외 — 예전 속성의 소유권이 살아 있어야
// Search Console "주소 변경" 도구를 쓸 수 있다.
// 값은 lib/site.ts와 같아야 한다 (next.config는 TS를 import하지 못해 여기 한 번 더 적는다).
const SITE_URL = "https://firezok.kr";
const LEGACY_HOST = "firelife.vercel.app";

// 티커가 바뀐 종목. 예전 주소·저장된 시뮬레이션이 깨지지 않게 새 티커로 보낸다.
// [예전, 새] — 2026-05-21 뱅크오브뉴욕멜론 BK → BNY.
const RENAMED_TICKERS = [["BK", "BNY"]];

const nextConfig = {
  // 같은 폴더에서 dev 서버를 둘 띄울 때 .next 를 서로 덮어쓰지 않게 한다(기본값은 그대로 .next)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    return [
      ...RENAMED_TICKERS.flatMap(([from, to]) => [
        { source: `/asset/${from}`, destination: `/asset/${to}`, permanent: true },
        { source: `/stocks/${from.toLowerCase()}`, destination: `/stocks/${to.toLowerCase()}`, permanent: true },
        { source: `/data/${from}.json`, destination: `/data/${to}.json`, permanent: false },
      ]),
      {
        source: "/:path((?!google[0-9a-f]+\\.html$|naver[0-9a-f]+\\.html$).*)",
        has: [{ type: "host", value: LEGACY_HOST }],
        destination: `${SITE_URL}/:path`,
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
