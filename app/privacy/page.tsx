import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: `${SITE_NAME}가 어떤 개인정보를 왜 수집하고 어떻게 보관·삭제하는지 안내합니다.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="개인정보처리방침"
      effective="2026년 12월 25일"
      intro={
        <>
          <p>
            {SITE_NAME}(이하 &quot;서비스&quot;)는 꼭 필요한 정보만 수집합니다. 백테스트와 수익률 조회는 로그인 없이 쓸 수 있고, 그 경우 개인을
            식별하는 정보를 수집하지 않습니다.
          </p>
          <p>
            <strong>변경 안내</strong>: 이 방침은 2026년 12월 25일부터 적용됩니다. 직전 방침(2026년 11월 30일)과 다른 점은 &quot;인스타그램 댓글과
            메시지&quot; 항목과 그에 따른 리틀리 안내가 추가된 것입니다. 이 자동 메시지 기능은 2026년 12월 17일에 먼저 시작했습니다.
          </p>
        </>
      }
      sections={[
        {
          title: "수집하는 정보",
          body: (
            <ul>
              <li>
                <strong>로그인할 때(선택)</strong>: 구글 계정의 이메일 주소, 이름, 프로필 이미지 주소. 비밀번호는 서비스에 전달되지 않습니다.
              </li>
              <li>
                <strong>직접 저장·작성한 내용</strong>: 포트폴리오(종목·수량·매수가), 관심종목, 저장한 시뮬레이션, 게시글·댓글·좋아요.
              </li>
              <li>
                <strong>자동으로 생기는 정보</strong>: 방문 페이지, 접속 국가, 기기·브라우저 종류 같은 이용 통계(쿠키 없이 집계). 브라우저 저장소에는
                화면 설정과 입력 중인 시뮬레이션 값이 기기 안에만 저장됩니다.
              </li>
            </ul>
          ),
        },
        {
          title: "인스타그램 댓글과 메시지",
          body: (
            <>
              <p>
                인스타그램 @firezok.kr의 릴스에 댓글을 남기면 관련 페이지 링크를 담은 메시지(DM)가 자동으로 가고, 댓글에 자동 답글이 달릴 수
                있습니다. 먼저 보내신 메시지에는 메타(인스타그램 운영사) 도구의 자동 답장이 갈 수 있습니다. 먼저 댓글이나 메시지를 남기지 않은
                분께는 보내지 않습니다.
              </p>
              <ul>
                <li>
                  <strong>쓰이는 정보</strong>: 인스타그램 계정 이름과 식별 번호, 남긴 댓글, 주고받은 메시지, 팔로우 여부, 메시지를 읽었는지와 링크를
                  눌렀는지.
                </li>
                <li>
                  <strong>쓰는 곳</strong>: 메시지와 답글 보내기, 발송·클릭 수 확인. 웹사이트 회원 정보와 연결하지 않습니다.
                </li>
                <li>
                  <strong>맡기는 곳</strong>: 리틀리(모두업 주식회사)의 자동 메시지 기능을 씁니다. 리틀리가 인스타그램 댓글·메시지 정보를 어떻게, 얼마 동안 보관하는지는{" "}
                  <a href="https://litt.ly/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                    리틀리 개인정보처리방침
                  </a>
                  에 따로 적혀 있지 않습니다(2026년 12월 17일 확인).
                </li>
                <li>
                  <strong>보관과 삭제</strong>: 주고받은 메시지는 인스타그램 대화함에 남고, 정해진 기간이 지나면 지우는 방식은 아닙니다. 댓글은
                  인스타그램에서 직접 지울 수 있습니다. 대화 내용을 지우고 싶으면 @firezok.kr로 메시지를 보내 주세요(로그인하면 건의·문의 게시판의
                  비공개 글로도 됩니다). 우리 쪽 대화를 지우고 리틀리에도 삭제를 요청합니다.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "이용 목적",
          body: (
            <ul>
              <li>로그인 유지와 본인 확인</li>
              <li>포트폴리오·관심종목·시뮬레이션 저장과 불러오기</li>
              <li>커뮤니티 운영(게시글 표시, 신고·약관 위반 대응)</li>
              <li>서비스 개선을 위한 통계 분석</li>
            </ul>
          ),
        },
        {
          title: "보관 기간과 삭제",
          body: (
            <>
              <p>회원 정보와 저장한 내용은 탈퇴(삭제 요청) 시까지 보관하며, 요청을 받으면 지체 없이 삭제합니다. 법령이 보관을 요구하는 경우에만 그 기간 동안 보관합니다.</p>
              <p>
                삭제·열람·정정 요청은{" "}
                <Link href="/board/feedback" className="text-primary underline underline-offset-4">
                  건의·문의 게시판
                </Link>
                (비공개 글)으로 보내 주세요. 저장한 데이터와 내가 쓴 글은 <strong>마이페이지 → 내 데이터 삭제</strong>에서 직접 한 번에 지울 수 있습니다.
              </p>
            </>
          ),
        },
        {
          title: "처리를 맡기는 곳(국외 이전 포함)",
          body: (
            <ul>
              <li>
                <strong>Supabase</strong>: 로그인과 데이터베이스 저장 (서버 위치: 대한민국 서울 리전)
              </li>
              <li>
                <strong>Vercel</strong>: 웹사이트 제공과 이용 통계 (미국 등 해외 서버를 거칩니다)
              </li>
              <li>
                <strong>Google</strong>: 구글 계정 로그인
              </li>
              <li>
                <strong>리틀리(모두업 주식회사)</strong>: 인스타그램 댓글 자동 메시지와 답글. 리틀리는 이용 통계 분석에 미국 업체(Google Analytics,
                Mixpanel)를 쓴다고 밝히고 있으며, 인스타그램 댓글·메시지 정보도 그곳으로 가는지는 확인되지 않았습니다.
              </li>
              <li>
                <strong>Meta</strong>: 인스타그램 메시지 자동 답장
              </li>
            </ul>
          ),
        },
        {
          title: "쿠키와 광고",
          body: (
            <p>
              로그인 상태 유지를 위해 쿠키를 사용합니다. 서비스에 광고가 게재되는 경우, Google 등 광고 사업자가 쿠키를 사용해 이용자의 방문 기록을
              바탕으로 광고를 보여줄 수 있습니다. 맞춤 광고는 Google 광고 설정에서 끌 수 있습니다.
            </p>
          ),
        },
        {
          title: "이용자의 권리",
          body: <p>언제든지 자신의 개인정보를 열람·정정·삭제하거나 처리 정지를 요구할 수 있고, 로그인 연결을 구글 계정 설정에서 해제할 수 있습니다.</p>,
        },
        {
          title: "안전하게 지키기 위한 조치",
          body: <p>모든 통신은 HTTPS로 암호화되며, 데이터베이스는 행 단위 접근 제어로 본인 데이터만 읽고 쓸 수 있게 제한합니다.</p>,
        },
        {
          title: "문의와 변경 안내",
          body: (
            <p>
              개인정보 관련 문의는 건의·문의 게시판으로 받습니다. 이 방침이 바뀌면 시행 7일 전에 이 페이지에 알립니다.
            </p>
          ),
        },
      ]}
    />
  );
}
