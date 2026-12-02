import sharp from "sharp";
import raw from "@/lib/seo/generated/seo-data.json";
import { buildPost, kstDate, type SeoData } from "@/lib/promo/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * SNS(인스타그램·스레드) 홍보 카드. 1080×1350(4:5) JPEG.
 *   /api/promo/card?d=2026-12-07&i=0     (d: 게시 날짜, i: 카드 순번. &f=png 이면 PNG 그대로)
 * 그날의 형식·종목·숫자는 lib/promo/content.ts가 정한다(사이트와 같은 seo-data.json).
 * 그림은 /api/promo/render(엣지)가 그리고, 인스타그램 게시 API가 JPEG만 받기 때문에 여기서 JPEG로 바꾼다.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get("d") ?? kstDate();
  const index = Number(url.searchParams.get("i") ?? "0");
  const post = buildPost(raw as unknown as SeoData, date);
  const card = post?.cards[index];

  if (!post || !card) {
    return new Response("no card for that date/index", { status: 404 });
  }

  const encoded = Buffer.from(JSON.stringify(card), "utf8").toString("base64url");
  const rendered = await fetch(`${url.origin}/api/promo/render?d=${encoded}`, { cache: "no-store" });
  if (!rendered.ok) {
    return new Response("render failed", { status: 502 });
  }

  const png = Buffer.from(await rendered.arrayBuffer());
  const headers = { "Cache-Control": "public, max-age=3600, s-maxage=86400" };
  if (url.searchParams.get("f") === "png") {
    return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
  }
  const jpeg = await sharp(png).flatten({ background: "#000000" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { ...headers, "Content-Type": "image/jpeg" } });
}
