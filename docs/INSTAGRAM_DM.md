# 인스타 댓글 → DM 링크

릴스 글의 안내를 보고 댓글을 남긴 사람에게 자료 링크를 DM으로 보낸다. 메타 공식 API의 비공개 답장(private reply)만 쓴다. 브라우저를 조작해 DM을 보내지 않는다.

```
댓글 → 첫 DM("팔로우하고 '받기'라고 답장해 주세요") → 답장 → 팔로우 확인 → 링크
```

- 코드: `lib/instagram/commentDm.ts`, 입구 `app/api/instagram/webhook/route.ts`, 검사 `node scripts/check_instagram_dm.mjs`(가짜 서버).
- **왜 답장을 한 번 받나:** 메타는 상대가 우리에게 메시지를 보낸 뒤에만 팔로우 여부를 알려 준다. 댓글만으로는 확인할 수 없다.
- **어떤 릴스에:** 글에 `댓글을 남기면 DM으로` 라는 말이 있는 릴스에만 답한다. 그 뒤에 적힌 `firezok.kr/…` 주소를 보낸다. 영상마다 코드를 고칠 필요가 없다.
  예: `📩 팔로우하고 댓글을 남기면 DM으로 비교표를 보내 드립니다: firezok.kr/compare/035420-ks-vs-035720-ks`
- "받기"·"링크"라고만 온 DM에 답한다. 다른 문의는 사람이 읽도록 건드리지 않는다.
- 댓글 하나에 DM은 한 번만 보낼 수 있고(메타 제한), 댓글 뒤 7일 안이어야 한다. 답장을 받은 뒤에는 24시간 안에만 이어서 보낼 수 있다.
- 댓글 내용, 아이디, 팔로우 여부를 저장하거나 기록하지 않는다.
- 같은 자료가 사이트에 공개돼 있다. "여기서만 주는 자료"라고 쓰지 않는다.

## 켜는 방법 (사람이 한 번)

1. 인스타그램 firezok.kr 을 프로페셔널 계정으로 둔다(공개 계정).
2. [Meta for Developers](https://developers.facebook.com/)에서 비즈니스용 앱을 만들고 "Instagram API with Instagram Login"을 추가한다.
3. 권한 `instagram_business_basic`, `instagram_business_manage_comments`, `instagram_business_manage_messages` 로 firezok.kr 의 토큰을 만든다.
4. Vercel → firelife → Settings → Environment Variables (값은 사람이 직접 넣는다)

| 이름 | 값 |
| --- | --- |
| `IG_USER_ID` | 인스타그램 계정 번호 |
| `IG_ACCESS_TOKEN` | 장기 토큰(60일) |
| `IG_APP_SECRET` | 웹훅 서명에 쓰는 앱 시크릿 |
| `IG_WEBHOOK_VERIFY_TOKEN` | 직접 정한 아무 긴 문자열 |
| `IG_DM_ENABLED` | `true` 일 때만 보낸다 |
| `IG_DM_REQUIRE_FOLLOW` | `false` 면 팔로우 확인 없이 첫 DM에 바로 링크 |

5. 다시 배포한 뒤, 메타 앱의 웹훅 주소에 `https://firezok.kr/api/instagram/webhook` 과 위 확인 문자열을 넣고 `comments`, `messages` 를 구독한다.
6. **앱과 아무 관계 없는 다른 계정**으로 댓글을 달아 DM이 오는지 본다. 이것이 되기 전에는 릴스 글에 안내 문구를 넣지 않는다.

7. 켜기 전에 개인정보처리방침에 "인스타 댓글·DM 응답에 계정 번호를 쓰고 저장하지 않는다"를 넣는다. 방침은 바뀌기 7일 전에 알린다고 약속돼 있다.

## 확인되지 않은 것 (2026-12-17 메타 문서 기준)

- **앱 심사가 필요한지.** 개요 문서는 내 계정만 쓰는 앱은 기본 접근으로 충분하다고 하는데, 웹훅 문서는 `comments` 알림에 고급 접근이 필요하다고 한다. 두 문서가 어긋난다. 6번 시험으로 판가름한다. 필요하면 앱 심사와 비즈니스 인증을 받아야 한다.
- 비공개 답장에 "받기" 버튼이 붙는지. 거절되면 글만 보내고, 상대가 "받기"라고 쓰면 된다.
- "받기" 버튼을 누른 것이 팔로우 확인 조건을 채우는지. 확인에 실패하면 링크를 그냥 보낸다.
- 팔로우를 조건으로 거는 것에 관한 메타 개발자 정책 전문은 읽지 못했다.
- 실제 토큰으로는 아직 한 번도 보내 보지 않았다.

토큰은 60일마다 갱신한다. 끄려면 `IG_DM_ENABLED` 를 지운다.
