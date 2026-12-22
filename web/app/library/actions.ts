"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/server/db";
import { currentMember } from "@/lib/server/session";
import { log, refund } from "@/lib/server/shop";
export async function refundMine(_: { message?: string; ok?: boolean }, f: FormData) {
  const m = await currentMember(), id = String(f.get("order") ?? "");
  if (!m) return { ok: false, message: "로그인이 풀렸습니다. 다시 로그인해 주세요" };
  const d = await db(), r = await refund(d, id, { userId: m.id, reason: "구매자 환불" });
  if (r.ok) await log(d, m.name, "환불", id, "구매자가 직접 환불");
  revalidatePath("/library", "layout");
  return r;
}
