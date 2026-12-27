import { db } from "@/lib/push-server";
import { readSaid } from "@/lib/product";
import { warn } from "@/lib/safety";
export const dynamic = "force-dynamic";
/** 공공자료에 없는 제품의 이름을 저장한다. 바코드와 제품 정보만 받고 누가 보냈는지는 남기지 않는다 */
export async function POST(r: Request) {
  if (!["same-origin", null].includes(r.headers.get("sec-fetch-site")) || !r.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "이 앱에서만 쓸 수 있어요." }, { status: 403 });
  const text = await r.text(); let x: unknown = null; try { if (text.length < 12000) x = JSON.parse(text); } catch {}
  const g = readSaid(x); if (!g) return Response.json({ error: "저장할 수 없는 제품이에요." }, { status: 400 });
  try { return Response.json({ saved: await db<boolean>("rpc/eat_goods_say", { method: "POST", body: { p_code: g.code, p_name: g.name, p_info: g.info } }) }); }
  catch (e) { warn(e); return Response.json({ error: "잠시 뒤 다시 해 주세요." }, { status: 503 }); }
}
