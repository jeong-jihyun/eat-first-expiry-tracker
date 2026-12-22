"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { finishOrder, startOrder } from "@/app/checkout/actions";

export function PayButton({ tier, label, practice }: { tier: string; label: string; practice: boolean }) {
  const [agree, setAgree] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function pay() {
    if (!agree) return setError("환불 안내를 확인하고 동의해 주세요");
    setBusy(true); setError("");
    try {
      const o = await startOrder(tier, agree);
      if ("error" in o) { setError(o.error!); return setBusy(false); }
      if (practice) { location.assign(`/checkout/success?paymentKey=practice_${o.orderId}&orderId=${o.orderId}&amount=${o.amount}`); return; }
      const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
      await (await loadTossPayments(o.clientKey)).payment({ customerKey: o.customerKey }).requestPayment({
        method: "CARD", amount: { currency: "KRW", value: o.amount }, orderId: o.orderId, orderName: o.orderName,
        successUrl: `${location.origin}/checkout/success`, failUrl: `${location.origin}/checkout/fail?tier=${tier}`,
        card: { useEscrow: false, flowMode: "DEFAULT", useCardPoint: false, useAppCardOnly: false } });
    } catch (e) { setError((e as { code?: string })?.code === "USER_CANCEL" ? "결제를 취소했습니다" : "결제창을 열지 못했습니다. 잠시 뒤 다시 눌러 주세요"); setBusy(false); }
  }
  return <div className="stack"><label className="agree"><input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError(""); }} /><span>키트를 내려받으면 직접 환불할 수 없다는 것을 확인했습니다</span></label>
    <button type="button" className="btn" disabled={busy} onClick={pay}>{busy ? "여는 중" : label}</button>{error && <p className="ferr" role="alert">{error}</p>}</div>;
}
export function FinishPay({ orderId, paymentKey, amount }: { orderId: string; paymentKey: string; amount: number }) {
  const router = useRouter(), started = useRef(false), [bad, setBad] = useState<{ retry: boolean; message: string } | null>(null);
  async function run() { setBad(null); const r = await finishOrder({ orderId, paymentKey, amount }).catch(() => ({ ok: false as const, retry: true, message: "연결이 끊겼습니다" })); if (r.ok) router.replace(`/library/${orderId}?new=1`); else setBad(r); }
  useEffect(() => { if (!started.current) { started.current = true; run(); } }, []);
  if (!bad) return <div className="empty" role="status"><p><b>결제를 확인하고 있습니다.</b></p><p>이 화면을 닫지 말고 잠시만 기다려 주세요.</p></div>;
  return <div className="empty" role="alert"><p><b>{bad.message}.</b></p><p>{bad.retry ? "다시 확인해도 두 번 결제되지 않습니다." : "결제가 끝나지 않았습니다."}</p>{bad.retry ? <button type="button" className="btn" onClick={run}>다시 확인하기</button> : <Link className="btn" href="/kits/nextjs">키트로 돌아가기</Link>}<Link href="/library">내 구매 보기</Link></div>;
}
