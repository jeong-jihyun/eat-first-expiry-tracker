import { readCode } from "@/lib/share-rules";
export const dynamic = "force-dynamic";
export const maxDuration = 20;
const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

/** 식품안전나라 바코드연계제품정보(C005). 2018년까지의 한국 제품 약 26만 건. 인증키가 있을 때만 본다. 이 서버는 http 만 받는다 */
async function korea(code: string): Promise<string> {
  const key = process.env.FOODSAFETY_KEY; if (!key) return "";
  const r = await fetch(`http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(key)}/C005/json/1/20/BAR_CD=${code}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  const x = (await r.json())?.C005, state = x?.RESULT?.CODE;
  if (state === "INFO-200") return "";
  if (state !== "INFO-000") throw new Error(`C005 ${state ?? r.status}`);
  // 같은 바코드가 공장마다 한 줄씩 있다. 아직 만드는 것을 먼저, 그다음 짧은 이름을 고른다
  const rows = (x.row ?? []).filter((v: any) => v.BAR_CD === code && v.PRDLST_NM).sort((a: any, b: any) => Number(!!a.END_DT) - Number(!!b.END_DT) || a.PRDLST_NM.length - b.PRDLST_NM.length);
  return tidy(rows[0]?.PRDLST_NM);
}
/** Open Food Facts(ODbL). 누구나 쓸 수 있지만 한국 제품은 적다 */
async function world(code: string): Promise<string> {
  const x = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ko`, { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "EatFirst/1.6 (https://github.com/jeong-jihyun/eat-first-expiry-tracker)" } });
  if (x.status !== 404 && !x.ok) throw new Error(`OFF ${x.status}`);
  const p = (await x.json())?.product; const name = tidy(p?.product_name_ko || p?.product_name);
  // 한국 바코드(880)인데 한글이 없는 이름은 수출품 이름(예: 독일어 algensalat)이라 알아볼 수 없다. 없는 것으로 친다
  return code.startsWith("880") && !/[가-힣]/.test(name) ? "" : name;
}
/** 바코드로 제품 이름 찾기 */
export async function GET(r: Request) {
  const code = readCode(new URL(r.url).searchParams.get("code") ?? "");
  const send = (name: string | null, keep: number) => Response.json({ name }, { headers: { "Cache-Control": keep ? `public, s-maxage=${keep}` : "no-store" } });
  if (!code) return send(null, 0);
  let failed = false;
  for (const look of [korea, world]) {
    try { const name = await look(code); if (name) return send(name, 30 * 86400); } catch (e) { failed = true; console.warn("[barcode]", String(e).replace(/\/api\/[^/]+\//, "/api/***/")); }
  }
  return send(null, failed ? 0 : 3600);
}
