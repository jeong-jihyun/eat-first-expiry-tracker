import "server-only";
import type { Mode, Order } from "../rules.ts";

/** known=true면 결제사가 분명히 거절한 것, false면 결과를 모르는 것(시간 초과 등) */
export class PayError extends Error {
  code: string; known: boolean;
  constructor(code: string, message: string, known = true) { super(message); this.code = code; this.known = known; }
}
export type Payment = { paymentKey: string; orderId: string; status: string; totalAmount: number; approvedAt: string | null };
export interface Gateway {
  confirm(i: { paymentKey: string; orderId: string; amount: number }): Promise<Payment>;
  get(key: string): Promise<Payment>;
  cancel(o: Order, reason: string): Promise<Payment>;
}

const env = (k: string) => process.env[k]?.trim() ?? "";
/** 키가 없으면 연습 결제, 테스트 키면 토스 시험 결제. 운영 키는 SALES_OPEN=1일 때만 받아들인다. */
export function payMode(): Mode {
  const c = env("TOSS_CLIENT_KEY"), s = env("TOSS_SECRET_KEY");
  if (c.startsWith("test_ck_") && s.startsWith("test_sk_")) return "test";
  if (env("SALES_OPEN") === "1" && c.startsWith("live_ck_") && s.startsWith("live_sk_")) return "live";
  return "practice";
}
export const salesOpen = () => payMode() === "live";
export const clientKey = () => (payMode() === "practice" ? "" : env("TOSS_CLIENT_KEY"));

async function call(path: string, method: "GET" | "POST", body?: object, idem?: string): Promise<Payment> {
  let res: Response;
  try {
    res = await fetch(`https://api.tosspayments.com/v1/payments${path}`, { method, cache: "no-store", signal: AbortSignal.timeout(30_000), body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Basic ${Buffer.from(`${env("TOSS_SECRET_KEY")}:`).toString("base64")}`, "Content-Type": "application/json", ...(idem ? { "Idempotency-Key": idem } : {}) } });
  } catch { throw new PayError("NO_ANSWER", "결제사 응답을 받지 못했습니다", false); }
  const j = await res.json().catch(() => null);
  if (!res.ok || !j) throw new PayError(j?.code ?? `HTTP_${res.status}`, j?.message ?? "결제사 응답을 받지 못했습니다", res.status >= 400 && res.status < 500 && res.status !== 409 && res.status !== 429);
  return { paymentKey: j.paymentKey, orderId: j.orderId, status: j.status, totalAmount: j.totalAmount, approvedAt: j.approvedAt ?? null };
}
export const toss: Gateway = {
  confirm: (i) => call("/confirm", "POST", i, `confirm-${i.orderId}`),
  get: (k) => call(`/${encodeURIComponent(k)}`, "GET"),
  cancel: (o, cancelReason) => call(`/${encodeURIComponent(o.payment_key!)}/cancel`, "POST", { cancelReason }, `refund-${o.id}`),
};
/** 연습 결제. 돈도 카드도 쓰지 않고 토스와 같은 모양의 답만 돌려준다. 제작자만 쓸 수 있다. */
export const practice: Gateway = {
  async confirm(i) { if (i.paymentKey !== `practice_${i.orderId}`) throw new PayError("INVALID", "연습 결제 정보가 올바르지 않습니다"); return { ...i, status: "DONE", totalAmount: i.amount, approvedAt: new Date().toISOString() }; },
  async get() { throw new PayError("NOT_FOUND", "연습 결제는 알림이 없습니다"); },
  async cancel(o) { return { paymentKey: o.payment_key!, orderId: o.id, status: "CANCELED", totalAmount: o.amount, approvedAt: null }; },
};
export const gatewayFor = (m: Mode): Gateway => (m === "practice" ? practice : toss);
