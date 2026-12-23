import { readCode } from "@/lib/share-rules";
export const dynamic = "force-dynamic";
/** 바코드로 제품 이름 찾기. 누구나 쓸 수 있는 Open Food Facts 자료(ODbL)를 본다. 한국 제품은 없는 것이 많다 */
export async function GET(r: Request) {
  const code = readCode(new URL(r.url).searchParams.get("code") ?? "");
  const send = (name: string | null, keep: number) => Response.json({ name }, { headers: { "Cache-Control": keep ? `public, s-maxage=${keep}` : "no-store" } });
  if (!code) return send(null, 0);
  try {
    const x = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ko`, { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "EatFirst/1.2 (https://github.com/jeong-jihyun/eat-first-expiry-tracker)" } });
    if (x.status !== 404 && !x.ok) throw new Error(String(x.status));
    const p = (await x.json())?.product, name = String(p?.product_name_ko || p?.product_name || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return send(name || null, 86400);
  } catch (e) { console.warn("[barcode]", String(e)); return send(null, 0); }
}
