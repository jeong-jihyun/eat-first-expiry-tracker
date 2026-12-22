import { db } from "@/lib/server/db";
import { payMode, toss } from "@/lib/server/payments";
import { applyWebhook } from "@/lib/server/shop";
/** 토스 개발자센터 > 웹훅에 등록할 주소. PAYMENT_STATUS_CHANGED를 고른다. */
export async function POST(req: Request) {
  if (payMode() === "practice") return Response.json({ result: "skipped" });
  const body = await req.json().catch(() => null);
  try { return Response.json({ result: await applyWebhook(await db(), toss, body) }); }
  catch (e) { console.error("결제 알림 처리 실패", (e as Error).message); return Response.json({ result: "retry" }, { status: 500 }); } // 200이 아니면 토스가 다시 보낸다
}
