import { readParts, type Info } from "@/lib/product";
import { db } from "@/lib/push-server";
import { safety, tidy, toGoods, warn, type Goods } from "@/lib/safety";
import { readCode } from "@/lib/share-rules";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** by: 공공자료(safety), 세계 자료(world), 앱을 쓰는 사람이 등록(people) */
type Got = { name: string; by?: "safety" | "world" | "people"; info?: Info; part?: boolean };
/** 우리 표에서 먼저 찾고, 없으면 식품안전나라에 물어 찾은 것을 우리 표에 넣는다. 원재료는 처음 찍을 때 한 번만 찾아 둔다 */
async function korea(code: string): Promise<Got> {
  let g: Goods | undefined, ours = true;
  try { g = (await db<Goods[]>(`eat_goods?code=eq.${code}&select=*`))[0]; } catch (e) { ours = false; warn(e); }
  if (!g) {
    const all = ours && (await db<{ done_at: string | null }[]>("eat_goods_load?id=eq.1&select=done_at").catch(() => []))[0]?.done_at;
    if (!all) g = (await safety("C005", 1, 20, `BAR_CD=${code}`)).rows.map(toGoods).filter((v) => v?.code === code).sort((a, b) => Number(a!.ended) - Number(b!.ended) || a!.name.length - b!.name.length)[0] ?? undefined;
    if (g && ours) await db("rpc/eat_goods_put", { method: "POST", body: { rows: [g] } }).catch(warn);
  }
  if (!g) return { name: "" };
  let parts = g.parts ?? null, part = false;
  if (!parts && g.report_no) try {
    parts = readParts((await safety("C002", 1, 100, `PRDLST_REPORT_NO=${g.report_no}`)).rows.filter((v) => v.PRDLST_REPORT_NO === g.report_no));
    if (ours) await db(`eat_goods?code=eq.${code}`, { method: "PATCH", body: { parts } }).catch(warn);
  } catch (e) { part = true; warn(e); }
  return { name: tidy(g.name), by: "safety", part, info: { maker: g.maker, kind: g.kind, keep: g.keep, parts: parts ?? [] } };
}
/** 앱을 쓰는 사람이 등록한 이름 */
async function people(code: string): Promise<Got> {
  const x = (await db<{ name: string; info: Partial<Info> }[]>(`eat_goods_said?code=eq.${code}&select=name,info&order=n.desc,updated_at.desc&limit=1`))[0];
  return x ? { name: x.name, by: "people", part: true, info: { maker: "", kind: "", keep: "", parts: [], ...x.info } } : { name: "" };
}
/** Open Food Facts(ODbL). 누구나 쓸 수 있지만 한국 제품은 적다 */
async function world(code: string): Promise<Got> {
  const x = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ko`, { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "EatFirst/1.6 (https://github.com/jeong-jihyun/eat-first-expiry-tracker)" } });
  if (x.status !== 404 && !x.ok) throw new Error(`OFF ${x.status}`);
  const p = (await x.json())?.product; const name = tidy(p?.product_name_ko || p?.product_name);
  // 한국 바코드(880)인데 한글이 없는 이름은 수출품 이름(예: 독일어 algensalat)이라 알아볼 수 없다. 없는 것으로 친다
  return code.startsWith("880") && !/[가-힣]/.test(name) ? { name: "" } : { name, by: "world" };
}
/** 바코드로 제품 이름과 정보 찾기 */
export async function GET(r: Request) {
  const code = readCode(new URL(r.url).searchParams.get("code") ?? "");
  const send = (x: Got | null, keep: number, failed = false) => Response.json({ name: x?.name ?? null, by: x?.by, info: x?.info, failed: failed || undefined }, { headers: { "Cache-Control": keep ? `public, s-maxage=${keep}` : "no-store" } });
  if (!code) return send(null, 0);
  let failed = false;
  for (const look of [korea, people, world]) {
    try { const x = await look(code); if (x.name) return send(x, x.by === "safety" && !x.part ? 30 * 86400 : 0, failed); } catch (e) { failed = true; warn(e); }
  }
  return send(null, 0, failed);
}
