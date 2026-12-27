import { readParts, type Info } from "@/lib/product";
import { readCode } from "@/lib/share-rules";
export const dynamic = "force-dynamic";
export const maxDuration = 20;
const tidy = (s: unknown, max = 40) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** 식품안전나라(이 서버는 http 만 받는다). 인증키가 없거나 자료가 없으면 빈 목록 */
async function safety(service: string, query: string, count: number): Promise<any[]> {
  const key = process.env.FOODSAFETY_KEY; if (!key) return [];
  const r = await fetch(`http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(key)}/${service}/json/1/${count}/${query}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  const all = await r.json(), x = all?.[service], state = x?.RESULT?.CODE ?? all?.RESULT?.CODE;
  if (state === "INFO-200") return [];
  if (state !== "INFO-000") throw new Error(`${service} ${state ?? r.status}`);
  return x.row ?? [];
}
type Got = { name: string; info?: Info; part?: boolean };
/** 바코드연계제품정보(C005): 2018년까지의 한국 제품 약 26만 건. 원재료는 품목보고번호로 C002에서 찾는다 */
async function korea(code: string): Promise<Got> {
  // 같은 바코드가 공장마다 한 줄씩 있다. 아직 만드는 것을 먼저, 그다음 짧은 이름을 고른다
  const x = (await safety("C005", `BAR_CD=${code}`, 20)).filter((v) => v.BAR_CD === code && v.PRDLST_NM).sort((a, b) => Number(!!a.END_DT) - Number(!!b.END_DT) || a.PRDLST_NM.length - b.PRDLST_NM.length)[0];
  if (!x) return { name: "" };
  let parts: string[] = [], part = false;
  if (/^\d+$/.test(x.PRDLST_REPORT_NO ?? "")) try { parts = readParts((await safety("C002", `PRDLST_REPORT_NO=${x.PRDLST_REPORT_NO}`, 100)).filter((v) => v.PRDLST_REPORT_NO === x.PRDLST_REPORT_NO)); } catch (e) { part = true; warn(e); }
  return { name: tidy(x.PRDLST_NM), part, info: { maker: tidy(x.BSSH_NM), kind: tidy(x.PRDLST_DCNM), keep: tidy(x.POG_DAYCNT, 120).replace(/^(\d+)\s*월$/, "$1개월"), parts } };
}
const warn = (e: unknown) => console.warn("[barcode]", String(e).replace(/\/api\/[^/]+\//, "/api/***/"));
/** Open Food Facts(ODbL). 누구나 쓸 수 있지만 한국 제품은 적다 */
async function world(code: string): Promise<Got> {
  const x = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ko`, { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "EatFirst/1.6 (https://github.com/jeong-jihyun/eat-first-expiry-tracker)" } });
  if (x.status !== 404 && !x.ok) throw new Error(`OFF ${x.status}`);
  const p = (await x.json())?.product; const name = tidy(p?.product_name_ko || p?.product_name);
  // 한국 바코드(880)인데 한글이 없는 이름은 수출품 이름(예: 독일어 algensalat)이라 알아볼 수 없다. 없는 것으로 친다
  return code.startsWith("880") && !/[가-힣]/.test(name) ? { name: "" } : { name };
}
/** 바코드로 제품 이름과 정보 찾기 */
export async function GET(r: Request) {
  const code = readCode(new URL(r.url).searchParams.get("code") ?? "");
  const send = (name: string | null, keep: number, info?: Info) => Response.json({ name, info }, { headers: { "Cache-Control": keep ? `public, s-maxage=${keep}` : "no-store" } });
  if (!code) return send(null, 0);
  let failed = false;
  for (const look of [korea, world]) {
    try { const x = await look(code); if (x.name) return send(x.name, x.part ? 0 : 30 * 86400, x.info); } catch (e) { failed = true; warn(e); }
  }
  return send(null, failed ? 0 : 3600);
}
