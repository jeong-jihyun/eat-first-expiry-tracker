import { createHash } from "node:crypto";
import { db } from "@/lib/push-server";
import { okData, okRoom } from "@/lib/share-rules";

export const dynamic = "force-dynamic";
const send = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
type Row = { rev: number; data: string };
/** 가족 냉장고. 번호(room)를 아는 사람만 읽고 쓴다. 내용은 암호문이라 서버도 읽지 못한다 */
export async function POST(r: Request) {
  if (!["same-origin", null].includes(r.headers.get("sec-fetch-site")) || !r.headers.get("content-type")?.startsWith("application/json")) return send({ error: "이 앱에서만 쓸 수 있어요." }, 403);
  const text = await r.text(); if (text.length > 165000) return send({ error: "음식이 너무 많아 함께 쓸 수 없어요." }, 413);
  let x: any; try { x = JSON.parse(text); } catch { return send({ error: "잘못된 요청이에요." }, 400); }
  if (!okRoom(x?.room)) return send({ error: "링크가 올바르지 않아요." }, 400);
  const room = createHash("sha256").update(x.room).digest("hex"), at = `eat_share?room=eq.${room}`;
  const row = async () => (await db<Row[]>(`${at}&select=rev,data`))[0];
  try {
    if (x.op === "get") {
      const now = await row(); if (!now) return send({ error: "끝난 냉장고예요." }, 404);
      return send(now.rev === x.rev ? { rev: now.rev } : now);
    }
    if (x.op === "end") { await db(at, { method: "DELETE" }); return send({ rev: 0 }); }
    if (!okData(x.data)) return send({ error: "잘못된 요청이에요." }, 400);
    if (x.op === "new") { await db("eat_share", { method: "POST", body: { room, data: x.data } }); return send({ rev: 1 }); }
    if (x.op === "put" && Number.isInteger(x.rev)) {
      const ok = await db<{ rev: number }[]>(`${at}&rev=eq.${x.rev}&select=rev`, { method: "PATCH", prefer: "return=representation", body: { data: x.data, rev: x.rev + 1, updated_at: new Date().toISOString() } });
      if (ok.length) return send({ rev: ok[0].rev });
      const now = await row(); return now ? send(now, 409) : send({ error: "끝난 냉장고예요." }, 404);
    }
    return send({ error: "잘못된 요청이에요." }, 400);
  } catch (e) { console.error("[share]", String(e)); return send({ error: "잠시 뒤 다시 해 주세요." }, 503); }
}
