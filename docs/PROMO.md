# SNS 홍보 자동화

월·수·금·토 21:30(한국 시간) 슬롯마다 GitHub Actions(`.github/workflows/promo.yml`)가 그 슬롯의 카드와 글을 만들고, 켜져 있으면 인스타그램·스레드에 게시한다.

| 요일 | 형식 | 내용 |
| --- | --- | --- |
| 월 | 종목 해부 | 한 종목의 10년 수익률, 연평균, 최대 낙폭, 연도별 수익률, 적립식 결과 |
| 수 | A vs B | 두 종목의 수익률·낙폭·변동성 비교 |
| 금 | 통념 검증 | 거치식 vs 적립식, 수익률이 다른 이유 |
| 토 | 10년 순위 | 카테고리별 연평균 Top 5와 최대 낙폭(레버리지 제외) |

- 내용·숫자: `lib/promo/content.ts` (사이트와 같은 `seo-data.json`). 종목 순서도 여기서 바꾼다.
- 카드 그림: `/api/promo/card?d=날짜&i=순번` (1080×1350 JPEG).
- 실행: `scripts/promo/plan.mjs`(초안 생성) → `scripts/promo/publish.mjs`(게시).
- 톤: 수익률과 낙폭을 같이 보여 주는 분석. "추천", "매수" 같은 표현은 쓰지 않는다. 모든 글에 기준일·통화 기준 줄과 면책 문구("과거 수익률이 미래를 보장하지 않으며, 투자 권유가 아닌 참고용 계산 도구입니다.")가 들어간다.
- 순위 글의 링크는 그 분류의 순위표(`/markets/us-etf`, `/markets/us-stocks`, `/markets/kr-stocks`)로 간다.
- 순위 글과 1번 카드에는 순위의 범위를 적는다: "파이어족에 수록된 <분류> 가운데 10년 데이터가 있는 N개(레버리지·인버스 제외)". 모집단은 글이 링크하는 순위표와 같은 묶음(`lib/seo/catalog.ts`의 `MARKET_HUBS` 분류와 `NAME_OVERRIDES` 분류 보정)이고, N은 거기서 레버리지·인버스를 뺀 뒤 실제로 순위를 매긴 종목 수다. 시장 전체의 순위가 아니다. `node scripts/check_promo_rank.mjs`가 순위표 방식으로 따로 세어 대조한다(`--live`를 주면 운영 순위표의 "10년 데이터가 있는 N개 중"과도 대조).
- 순위에서 빼는 레버리지·인버스 목록은 `content.ts`의 `LEVERAGED`다. 종목을 추가할 때 운용사 상품명에 Ultra·2x·3x·Bull·Bear·Short·Inverse·Leverage가 있으면 여기에도 넣는다.

## 날짜 안전장치

GitHub 예약 실행은 제시간에 돌지 않는다. 이 저장소에서 수요일 슬롯이 26.7시간 뒤(금 00:13)에, 금요일 슬롯이 8.6시간 뒤(토 06:05)에 돌았다. 규칙은 `lib/promo/schedule.ts`에 순수 함수로 있고 `node scripts/check_promo_schedule.mjs`로 검증한다.

1. **글의 날짜는 슬롯의 날짜다.** 날짜를 지정하지 않은 실행은 "실행 시각 이전의 가장 가까운 슬롯"의 날짜로 글을 만든다. 실행 시점의 오늘 날짜를 쓰지 않는다. `plan.mjs`가 정한 날짜를 `publish.mjs`가 그대로 받는다.
2. **슬롯에서 12시간 넘게 지난 실행은 게시하지 않는다**(초안은 만든다). 가장 늦게 나가는 시각이 다음 날 09:30이다. 한도는 저장소 변수 `PROMO_MAX_DELAY_HOURS`로 바꿀 수 있다.
3. **게시 직전에 계정의 최근 글을 조회해 같은 슬롯 분이 있으면 올리지 않는다.** 같은 글(첫 줄 일치)은 슬롯 날짜 00:00부터, 다른 글은 슬롯 시각(21:30)부터 본다. 조회에 실패하면 올리지 않는다. 워크플로는 한 번에 하나만 돈다(`concurrency`).
4. 수동 실행에서 날짜를 직접 넣으면 지연 한도를 적용하지 않는다. 그래도 게시 요일(월·수·금·토)이 아닌 날짜와 미래 날짜는 게시하지 않고, 중복 확인은 똑같이 한다.

한계: 슬롯 시각 전에 **문구를 고쳐서** 손으로 올린 글은 같은 글로 알아보지 못한다(그날은 자동 게시를 끄거나, 고치지 않은 글을 올린다). 중복 조회는 실제 토큰으로 호출해 본 적이 없다 — 응답 모양은 메타 문서 기준이며, 가짜 서버로만 확인했다.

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

## 내 PC 크롬으로 올리기 (`scripts/promo/browser.mjs`)

Meta 개발자 앱·토큰이 준비되지 않았을 때 쓰는 경로다. 내 PC의 크롬을 전용 프로필로 열어 인스타그램·스레드·네이버 블로그에 글과 사진을 채운다.

```
npm run promo:login     # 처음 한 번. 열린 크롬 창에서 세 곳에 직접 로그인한다
npm run promo:check     # 로그인 상태 확인
npm run promo:post                         # 오늘 분을 인스타그램·스레드에 (게시 전 y로 확인)
npm run promo:post -- --to=naver           # 네이버 블로그 (글·사진만 채우고 발행은 직접 누른다)
npm run promo:post -- --date=2026-12-04 --dry   # 게시 직전까지만 해 보기
```

- **비밀번호를 다루지 않는다.** 아이디·비밀번호 파일이 없다. 로그인은 사람이 전용 크롬 창에서 하고, 그 상태가 `%LOCALAPPDATA%\firezok-poster\chrome-profile`에 남는다. 보안 문자와 2단계 인증도 사람이 직접 처리한다. 이 폴더는 로그인된 브라우저와 같으므로 남에게 주거나 저장소·클라우드에 올리지 않는다.
- 게시 전에 계정을 확인한다(`accounts.json`의 계정 프로필에서 "프로필 편집"이 보여야 한다). 다른 계정이면 올리지 않는다.
- 같은 날짜·같은 곳에는 한 번만 올린다(`posted.json`).
- 자동으로 못 누른 단계가 있으면 멈추고 그 단계만 직접 해 달라고 묻는다. 사이트 화면이 바뀌면 이 스크립트의 선택자를 고쳐야 한다.
- 네이버 블로그는 항상 발행 직전에 멈춘다. 자동 발행 옵션은 없다.
- 브라우저 자동 조작은 각 서비스가 공식적으로 지원하는 방식이 아니다. 하루 한두 건, 사람이 확인하는 용도로만 쓴다. Meta 토큰이 준비되면 위의 API 경로(GitHub Actions)로 옮긴다.
