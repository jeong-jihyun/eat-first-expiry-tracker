"use server";
import { redirect } from "next/navigation";
import { isTier, TIER_NAME } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { canBuy } from "@/lib/server/guard";
import { clientKey, PayError, payMode } from "@/lib/server/payments";
import { currentMember } from "@/lib/server/session";
import { confirmOrder, createOrder, log } from "@/lib/server/shop";

export async function startOrder(tier: string, agreed: boolean) {
  const m = await currentMember();
  if (!m) return { error: "로그인이 풀렸습니다. 다시 로그인해 주세요" };
  if (!canBuy(m)) return { error: "아직 판매 전입니다" };
  if (!isTier(tier)) return { error: "라이선스를 골라 주세요" };
  if (agreed !== true) return { error: "환불 안내를 확인하고 동의해 주세요" };
  const o = await createOrder(await db(), m, tier, payMode());
  return { orderId: o.id, amount: o.amount, orderName: `첫줄키트 Next.js (${TIER_NAME[tier]})`, clientKey: clientKey(), customerKey: m.id };
}
export async function finishOrder(i: { orderId: string; paymentKey: string; amount: number }): Promise<{ ok: true } | { ok: false; retry: boolean; message: string }> {
  const m = await currentMember();
  if (!m) return { ok: false, retry: true, message: "로그인이 풀렸습니다. 다시 로그인한 뒤 이 화면을 새로 고쳐 주세요" };
  if (typeof i?.orderId !== "string" || typeof i.paymentKey !== "string" || !Number.isSafeInteger(i.amount)) return { ok: false, retry: false, message: "결제 정보가 올바르지 않습니다" };
  try {
    const d = await db(), o = await confirmOrder(d, m.id, i);
    await log(d, m.name, "구매", o.id, TIER_NAME[o.tier]);
    return { ok: true };
  } catch (e) {
    if (e instanceof PayError) return { ok: false, retry: !e.known, message: e.message };
    console.error("결제 승인 실패", i.orderId, (e as Error).message);
    return { ok: false, retry: true, message: "결제 결과를 확인하지 못했습니다" };
  }
}
export async function toLibrary(id: string) { redirect(`/library/${encodeURIComponent(id)}`); }
