import type { Metadata } from "next";
import { FinishPay } from "@/components/pay";
export const metadata: Metadata = { title: "결제 확인", referrer: "no-referrer" };
export default async function Success({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, s = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
  return <div className="wrap page narrow"><h1 className="solo-title">결제 확인</h1><FinishPay orderId={s("orderId")} paymentKey={s("paymentKey")} amount={/^\d{1,9}$/.test(s("amount")) ? Number(s("amount")) : -1} /></div>;
}
