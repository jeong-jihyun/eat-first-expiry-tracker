/** 식품안전나라 자료(이 서버는 http 만 받는다). 서버에서만 쓴다 */
export async function safety(service: string, from: number, to: number, query = "", wait = 6000): Promise<{ rows: any[]; total: number }> {
  const key = process.env.FOODSAFETY_KEY; if (!key) return { rows: [], total: 0 };
  const r = await fetch(`http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(key)}/${service}/json/${from}/${to}${query && `/${query}`}`, { cache: "no-store", signal: AbortSignal.timeout(wait) });
  const all = await r.json(), x = all?.[service], state = x?.RESULT?.CODE ?? all?.RESULT?.CODE;
  if (state === "INFO-200") return { rows: [], total: Number(x?.total_count) || 0 };
  if (state !== "INFO-000") throw new Error(`${service} ${state ?? r.status}`);
  return { rows: x.row ?? [], total: Number(x.total_count) || 0 };
}
export const tidy = (s: unknown, max = 40) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
export const warn = (e: unknown) => console.warn("[goods]", String(e).replace(/\/api\/[^/]+\//, "/api/***/"));
export type Goods = { code: string; name: string; maker: string; kind: string; keep: string; report_no: string | null; ended: boolean; parts?: string[] | null };
/** 공공자료 한 줄을 우리 표의 모양으로 바꾼다 */
export function toGoods(x: any): Goods | null {
  const code = String(x?.BAR_CD ?? "").trim(), name = tidy(x?.PRDLST_NM, 80);
  if (!/^\d{13}$/.test(code) || !name) return null;
  return { code, name, maker: tidy(x.BSSH_NM, 80), kind: tidy(x.PRDLST_DCNM, 80), keep: tidy(x.POG_DAYCNT, 200).replace(/^(\d+)\s*월$/, "$1개월"), report_no: /^\d{5,30}$/.test(x.PRDLST_REPORT_NO ?? "") ? x.PRDLST_REPORT_NO : null, ended: !!x.END_DT };
}
