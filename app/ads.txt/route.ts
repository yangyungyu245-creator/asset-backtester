/**
 * 애드센스 ads.txt. NEXT_PUBLIC_ADSENSE_CLIENT(ca-pub-…)가 있으면 그 값으로 만든다.
 */
export const dynamic = "force-static";

export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  const pub = client.replace(/^ca-/, "");
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "# ads.txt — 애드센스 승인 후 NEXT_PUBLIC_ADSENSE_CLIENT를 설정하세요\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
