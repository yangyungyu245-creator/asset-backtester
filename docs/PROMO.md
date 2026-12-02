# SNS 홍보 자동화

월·수·금·토 21:30(한국 시간)에 GitHub Actions(`.github/workflows/promo.yml`)가 그날의 카드와 글을 만들고, 켜져 있으면 인스타그램·스레드에 게시한다.

| 요일 | 형식 | 내용 |
| --- | --- | --- |
| 월 | 종목 해부 | 한 종목의 10년 수익률, 연평균, 최대 낙폭, 연도별 수익률, 적립식 결과 |
| 수 | A vs B | 두 종목의 수익률·낙폭·변동성 비교 |
| 금 | 통념 검증 | 거치식 vs 적립식, 수익률이 다른 이유 |
| 토 | 10년 순위 | 카테고리별 연평균 Top 5와 최대 낙폭(레버리지 제외) |

- 내용·숫자: `lib/promo/content.ts` (사이트와 같은 `seo-data.json`). 종목 순서도 여기서 바꾼다.
- 카드 그림: `/api/promo/card?d=날짜&i=순번` (1080×1350 JPEG).
- 실행: `scripts/promo/plan.mjs`(초안 생성) → `scripts/promo/publish.mjs`(게시).
- 톤: 수익률과 낙폭을 같이 보여 주는 분석. "추천", "매수" 같은 표현은 쓰지 않는다. 모든 글에 "투자 권유 아님"이 들어간다.

## 켜는 방법 (한 번만)

1. 인스타그램을 프로페셔널(비즈니스 또는 크리에이터) 계정으로 바꾼다. 스레드 계정을 만든다.
2. [Meta for Developers](https://developers.facebook.com/)에서 앱을 만들고 "Instagram API with Instagram Login"과 "Threads API"를 추가한다.
3. 권한: 인스타그램 `instagram_business_basic`, `instagram_business_content_publish` / 스레드 `threads_basic`, `threads_content_publish`. 본인 계정을 테스터로 추가하면 앱 심사 없이 본인 계정에 게시할 수 있다.
4. 각 계정의 사용자 ID와 장기 액세스 토큰(60일)을 발급받는다.
5. GitHub 저장소 → Settings → Secrets and variables → Actions
   - Secrets: `IG_USER_ID`, `IG_ACCESS_TOKEN`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`
   - Variables: `PROMO_ENABLED` = `true`
6. Actions → SNS Promo → Run workflow 에서 "실제로 게시"를 켜고 한 번 돌려 확인한다.

`PROMO_ENABLED`가 `true`가 아니거나 시크릿이 없으면 게시하지 않고 초안만 만든다(실행 결과의 `promo-drafts`에 첨부).

## 알아 둘 것

- **토큰은 60일마다 갱신**해야 한다. 만료되면 게시 단계가 실패하고 GitHub가 실패 메일을 보낸다.
- **네이버 블로그는 자동 게시하지 않는다.** 공식 글쓰기 API가 없고, 매크로로 올리는 것은 네이버 약관 위반이다. `promo-drafts`의 `naver-blog.md`를 붙여 넣어 직접 올린다.
- 끄려면 `PROMO_ENABLED`를 지우거나 `false`로 바꾼다.
- 게시 API 사양은 2026-12 기준 메타 문서를 따랐다(인스타그램은 JPEG만, 캐러셀 최대 20장, 스레드 글 500자). 실제 토큰으로는 아직 한 번도 게시해 보지 않았다.
