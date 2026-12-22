import { csvCell, minute, MODE_NAME, TIER_NAME, type Order } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { requireMaker } from "@/lib/server/guard";
export async function GET() {
  await requireMaker();
  const rows = await (await db()).list<Order>("flk_orders", { in: { status: ["paid", "refunding", "refunded"] }, order: "paid_at" });
  const lines = [["주문 번호", "라이선스", "금액", "상태", "결제 종류", "결제한 때", "환불한 때"], ...rows.map((o) => [o.id, TIER_NAME[o.tier], o.amount, { paid: "결제함", refunding: "환불 확인 중", refunded: "환불함" }[o.status as "paid"], MODE_NAME[o.mode], minute(o.paid_at!), o.refunded_at ? minute(o.refunded_at) : ""])];
  return new Response("\uFEFF" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="first-line-kit-sales.csv"', "Cache-Control": "private, no-store" } });
}
