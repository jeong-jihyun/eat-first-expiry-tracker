import { db } from "@/lib/push-server";
import { safety, toGoods, warn } from "@/lib/safety";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** 공공자료를 이어서 받아 우리 표에 넣는다. 매일 저절로 불리고, 몇 번을 불러도 정한 횟수만 받는다. 다 받으면 아무 일도 하지 않는다 */
export async function GET() {
  const t0 = Date.now(), at = "eat_goods_load?id=eq.1";
  try {
    const turn = (await db<{ page_start: number; left_calls: number }[]>("rpc/eat_goods_claim", { method: "POST", body: {} }))[0];
    if (turn && process.env.FOODSAFETY_KEY) {
      let next = turn.page_start, used = 80 - turn.left_calls;
      try {
        while (used < 80 && Date.now() - t0 < 38000) {
          used++; await db(at, { method: "PATCH", body: { used } });
          const { rows, total } = await safety("C005", next, next + 999, "", 15000), list = rows.map(toGoods).filter((x) => x !== null);
          if (list.length) await db("rpc/eat_goods_put", { method: "POST", body: { rows: list } });
          if (!total) throw new Error("C005 total 0");
          next += 1000; const end = next > total; await db(at, { method: "PATCH", body: { next, total, ...(end ? { done_at: new Date().toISOString() } : {}) } });
          if (end) break;
        }
      } catch (e) { warn(e); }
      await db(at, { method: "PATCH", body: { busy_until: new Date().toISOString() } });
    }
    const s = (await db<{ next: number; total: number | null; used: number; done_at: string | null }[]>(`${at}&select=next,total,used,done_at`))[0];
    return Response.json({ got: s.total ? Math.min(s.next - 1, s.total) : 0, total: s.total, used: s.used, done: !!s.done_at }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { warn(e); return Response.json({ error: "받지 못했습니다" }, { status: 500 }); }
}
