import { JsonLd } from "@/components/seo/SeoBits";
import { SITE_NAME, SITE_NAME_EN, SITE_URL } from "@/lib/site";

/**
 * 홈에만 넣는 구조화 데이터. 검색엔진에 사이트 이름("파이어족" = "FIREZOK")과 운영 주체를 알려 준다.
 * - logo는 저장소에 실제로 있는 app/icon.png(192×192)가 서빙되는 주소다.
 * - SearchAction은 넣지 않았다. /search는 주소의 검색어(?q=)를 읽지 않아서, 검색 결과로 바로 가는 주소가 없다.
 */
export function HomeJsonLd() {
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: [SITE_NAME_EN, `${SITE_NAME} ${SITE_NAME_EN}`],
    url: `${SITE_URL}/`,
    inLanguage: "ko-KR",
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: SITE_NAME_EN,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/icon.png`,
  };
  return (
    <>
      <JsonLd data={website} />
      <JsonLd data={organization} />
    </>
  );
}
