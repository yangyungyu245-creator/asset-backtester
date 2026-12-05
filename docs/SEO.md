# 프로그래매틱 SEO

검색 유입용 정적 페이지를 데이터에서 자동으로 만든다. 사람이 손대는 건 템플릿과 `lib/seo/catalog.ts`뿐이다.

## 페이지

| 유형 | URL | 개수 | 비고 |
| --- | --- | --- | --- |
| 종목 단독 | `/stocks/nvda`, `/stocks/005930-ks` | 376 | 데이터 3년 미만은 `noindex` (사이트맵에서도 제외) |
| 종목 비교 | `/compare/qqq-vs-spy` | 1,711 | `COMPARE_TARGETS` 59개의 모든 조합. 순서가 뒤집힌 주소는 308 리다이렉트 |
| 섹터·테마 허브 | `/sectors/semiconductor`, `/etf/dividend` | 16 | `HUBS` |
| 시장 허브 | `/markets/us-stocks` | 6 | `MARKET_HUBS` |
| 목록 | `/stocks`, `/compare` | 2 | 모든 페이지가 홈에서 3클릭 안 |

## 데이터 흐름 (설계 문서와 다른 점)

설계 문서는 Supabase 테이블 + 매일 크론 + 재검증 API였지만, 실제 저장소는 이미
**주간 GitHub Actions가 `public/data/*.json`을 커밋 → Vercel 자동 재배포** 구조다.
그래서 Supabase를 거치지 않는다.

```
주간 크론 (월 03:00 KST) → public/data/*.json 커밋 → Vercel 빌드
  → prebuild: node scripts/build_seo_data.mjs → lib/seo/generated/seo-data.json (1.2MB, gitignore)
  → next build: SEO 페이지 약 2,110개 정적 생성 (로컬 빌드 64초)
```

- 재검증 API·service role 키·새 테이블이 필요 없다. 장애 지점이 하나 줄었다.
- 갱신 주기는 주 1회다. 매일로 바꾸려면 `.github/workflows`의 cron만 바꾸면 된다.
- 지표: 거치식 총수익, CAGR, MDD, 연율 변동성, 적립식(매달 마지막 거래일 매수·N×12회 — 계산기와 같은 규칙 `lib/seo/dca.ts`), 원화 환산(USD·JPY), 연도별 수익률, 전체 기간 MDD와 회복 기간.
  비교쌍의 상관계수와 12개월 롤링 승률은 페이지 렌더 때 월간 데이터로 계산한다.

## 수익화 스위치 (Vercel 환경변수)

코드 수정 없이 환경변수만 넣고 재배포하면 켜진다. 없으면 아무것도 그리지 않는다.

| 변수 | 값 | 효과 |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Search Console HTML 태그의 content 값 | 소유 확인 메타태그 |
| `NEXT_PUBLIC_NAVER_SITE_VERIFICATION` | 네이버 서치어드바이저 content 값 | 소유 확인 메타태그 |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | `ca-pub-XXXXXXXXXXXXXXXX` | 애드센스 스크립트 + `/ads.txt` |
| `NEXT_PUBLIC_ADSENSE_SLOT_INARTICLE` | 인아티클 광고 단위 ID | 지표 표 아래 광고 1개 (첫 화면 밖) |

## 등록 순서

1. Search Console: 도메인 속성 대신 **URL 접두어** `https://firezok.kr/` → HTML 태그 방식 → content 값을 환경변수에 → 재배포 → 확인 → 사이트맵 `sitemap.xml` 제출.
2. 네이버 서치어드바이저: 사이트 등록 → HTML 태그 → 환경변수 → 확인 → 요청 › 사이트맵 제출 `https://firezok.kr/sitemap.xml`.
3. 애드센스는 색인이 쌓인 뒤(설계 문서 기준 월 1만 세션)에 신청한다. 승인되면 환경변수 두 개.

## 법적 문구

모든 SEO 페이지 하단에 면책 문구·데이터 기준일·출처를 표시한다. 문장 생성 규칙(`lib/seo/narrative.ts`)은
"추천·매수" 표현을 쓰지 않고 과거 사실만 서술한다.

**남은 위험:** 가격 데이터는 Yahoo Finance(yfinance)에서 온다. 광고를 붙이기 전에 상업적 이용 조건을 확인해야 한다.
페이지는 일별 원본 가격을 노출하지 않고 가공 지표와 월말 기준 차트만 보여준다.

## 아직 안 한 것

- 전략 페이지(`/strategies/...`, 설계 문서 약 20개)
- 증권사 제휴 박스 (제휴 프로그램 확보 후)
- 사이트맵 유형별 분리 (지금 2,300개로 한도 50,000에 한참 못 미쳐 불필요)

## 도메인 (2026-11-30 변경)

- 사이트 이름과 주소는 `lib/site.ts` 한 곳에서 정한다 (`next.config.js`에 주소가 한 번 더 적혀 있다 — 리다이렉트용).
- `firelife.vercel.app` → `firezok.kr` 308 영구 이동. 단 `google….html`, `naver….html` 소유 확인 파일은 예외
  (예전 Search Console 속성을 살려 둬야 "주소 변경" 도구를 쓸 수 있다).
- 새 도메인은 Search Console·네이버에 **새 속성으로 다시 등록**하고 사이트맵을 다시 제출한다.
