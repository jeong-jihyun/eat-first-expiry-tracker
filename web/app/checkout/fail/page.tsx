import type { Metadata } from "next";
import Link from "next/link";
import { isTier } from "@/lib/rules";
export const metadata: Metadata = { title: "결제하지 못함" };
const WHY: Record<string, string> = { PAY_PROCESS_CANCELED: "결제를 취소했습니다.", USER_CANCEL: "결제를 취소했습니다.", REJECT_CARD_COMPANY: "카드사에서 결제를 거절했습니다. 다른 카드로 해 보세요." };
export default async function Fail({ searchParams }: { searchParams: Promise<{ code?: string; tier?: string }> }) {
  const q = await searchParams;
  return <div className="wrap page narrow"><h1 className="solo-title">결제하지 못했습니다</h1><div className="empty"><p><b>{(typeof q.code === "string" && Object.hasOwn(WHY, q.code) && WHY[q.code]) || "결제가 끝나지 않았습니다."}</b></p><p>돈은 나가지 않았습니다.</p><Link className="btn" href={`/checkout?tier=${isTier(q.tier) ? q.tier : "solo"}`}>다시 결제하기</Link></div></div>;
}
