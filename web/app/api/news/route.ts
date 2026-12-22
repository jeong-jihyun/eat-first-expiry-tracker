import { parseFeed, pick, SOURCES } from "@/lib/news";

export const dynamic = "force-dynamic";

/** 두 기관의 RSS 를 읽어 제목·날짜·원문 주소만 돌려준다. 30분 동안 같은 결과를 쓴다. */
export async function GET() {
  const got = await Promise.allSettled(SOURCES.map(async (s) => {
    const r = await fetch(s.feed, { cache: "no-store", signal: AbortSignal.timeout(7000), headers: { "User-Agent": "eat-first/1.0 (+https://github.com/jeong-jihyun/eat-first-expiry-tracker)" } });
    if (!r.ok) throw new Error(`${s.name} ${r.status}`);
    const list = parseFeed(await r.text(), s);
    if (!list.length) throw new Error(`${s.name} 항목 없음`);
    return list;
  }));
  got.forEach((g) => { if (g.status === "rejected") console.warn("[news]", String(g.reason)); });
  const items = pick(got.flatMap((g) => (g.status === "fulfilled" ? g.value : [])));
  return Response.json({ items }, { headers: { "Cache-Control": items.length ? "public, s-maxage=1800, stale-while-revalidate=86400" : "no-store" } });
}
