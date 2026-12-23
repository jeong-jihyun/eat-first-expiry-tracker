import { db, forget, keys, ring } from "@/lib/push-server";
import { okEndpoint, readDays, readDevice } from "@/lib/push-rules";

export const dynamic = "force-dynamic";
const no = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => { console.error("[push]", String(e)); return no(503, "알림 서버가 잠시 쉬고 있어요."); };
/** 다른 사이트가 이 주소를 부르지 못하게 */
const mine = (r: Request) => ["same-origin", null].includes(r.headers.get("sec-fetch-site")) && r.headers.get("content-type")?.startsWith("application/json");

export async function GET() {
  try { return Response.json({ key: (await keys()).public_key }, { headers: { "Cache-Control": "no-store" } }); } catch (e) { return fail(e); }
}
export async function PUT(r: Request) {
  if (!mine(r)) return no(403, "이 앱에서만 쓸 수 있어요.");
  const text = await r.text(); if (text.length > 12000) return no(413, "내용이 너무 길어요.");
  let x: any; try { x = JSON.parse(text); } catch { return no(400, "잘못된 요청이에요."); }
  const d = readDevice(x?.device), days = readDays(x?.days);
  if (!d || !days) return no(400, "이 기기는 알림을 받을 수 없어요.");
  try {
    await db("eat_push?on_conflict=endpoint", { method: "POST", prefer: "resolution=merge-duplicates", body: { ...d, days, updated_at: new Date().toISOString() } });
    if (x.test !== true) return Response.json({ ok: true });
    const old = new Date(Date.now() - 15000).toISOString(), q = `eat_push?endpoint=eq.${encodeURIComponent(d.endpoint)}&or=(last_test.is.null,last_test.lt.${old})`;
    const got = await db<unknown[]>(q, { method: "PATCH", prefer: "return=representation", body: { last_test: new Date().toISOString() } });
    if (!got.length) return no(429, "조금 전에 보냈어요. 15초 뒤에 다시 눌러 주세요.");
    const s = await ring(d, "test"); if (s === "gone") await forget(d.endpoint);
    return s === "ok" ? Response.json({ ok: true }) : no(502, s === "gone" ? "알림 등록이 풀렸어요. 껐다가 다시 켜 주세요." : "알림을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.");
  } catch (e) { return fail(e); }
}
export async function DELETE(r: Request) {
  if (!mine(r)) return no(403, "이 앱에서만 쓸 수 있어요.");
  const x = await r.json().catch(() => null);
  if (!okEndpoint(x?.endpoint)) return no(400, "잘못된 요청이에요.");
  try { await forget(x.endpoint); return Response.json({ ok: true }); } catch (e) { return fail(e); }
}
