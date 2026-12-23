import { db, forget, ring } from "@/lib/push-server";
import { korea, type Device } from "@/lib/push-rules";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/**
 * 매일 아침 한 번 Vercel 이 부른다(vercel.json). 먼저 '오늘 보냄' 표시를 하고 보내므로 몇 번을 불러도 한 기기에 하루 한 번만 간다.
 */
export async function GET() {
  const { day, hour } = korea();
  if (hour < 8 || hour >= 21) return Response.json({ skipped: "보내는 시간이 아닙니다" });
  try {
    const list = await db<Device[]>(`eat_push?days=cs.{${day}}&or=(last_sent.is.null,last_sent.lt.${day})&select=endpoint,p256dh,auth`, { method: "PATCH", prefer: "return=representation", body: { last_sent: day } });
    const n = { ok: 0, gone: 0, fail: 0 };
    for (let i = 0; i < list.length; i += 20) await Promise.all(list.slice(i, i + 20).map(async (d) => {
      let s = await ring(d, "daily"); if (s === "fail") s = await ring(d, "daily");
      n[s]++; if (s === "gone") await forget(d.endpoint);
    }));
    console.log("[remind]", day, JSON.stringify(n));
    return Response.json(n);
  } catch (e) { console.error("[remind]", String(e)); return Response.json({ error: "보내지 못했습니다" }, { status: 500 }); }
}
