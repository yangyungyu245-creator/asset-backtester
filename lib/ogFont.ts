/**
 * 공유 카드(ImageResponse)용 한글 폰트. satori는 기본 글꼴에 한글이 없어 그대로 두면 □로 나온다.
 * Google Fonts에서 카드에 쓰인 글자만 잘라 받는다. User-Agent를 보내지 않아야 TTF를 준다
 * (브라우저 UA면 WOFF2 → satori가 못 읽음).
 */
async function loadKoreanFont(text: string, weight: number) {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(text)}`,
    ).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export async function koreanFonts(text: string) {
  const [bold, regular] = await Promise.all([loadKoreanFont(text, 800), loadKoreanFont(text, 500)]);
  const fonts = [
    ...(bold ? [{ name: "NotoKR", data: bold, weight: 800 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "NotoKR", data: regular, weight: 500 as const, style: "normal" as const }] : []),
  ];
  return fonts.length ? fonts : undefined;
}
