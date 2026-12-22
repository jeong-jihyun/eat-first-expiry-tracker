import type { Metadata } from "next";
import Link from "next/link";
import { AlertButton } from "@/components/alert-button";
import { LoginPanel } from "@/components/login-panel";
import { PayButton } from "@/components/pay";
import { LICENSES } from "@/lib/kit";
import { isTier, REFUND_DAYS, TIER_NAME, won } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { canBuy } from "@/lib/server/guard";
import { payMode } from "@/lib/server/payments";
import { currentMember, loginOptions } from "@/lib/server/session";
import { prices } from "@/lib/server/shop";
export const metadata: Metadata = { title: "구매하기" };
const MODE = { practice: "연습 결제입니다. 카드도 돈도 쓰지 않습니다.", test: "토스 시험 결제입니다. 실제 돈은 나가지 않습니다.", live: "" };
export default async function Checkout({ searchParams }: { searchParams: Promise<{ tier?: string }> }) {
  const q = await searchParams, tier = isTier(q.tier) ? q.tier : "solo", m = await currentMember();
  if (!m) return <div className="wrap page"><LoginPanel options={loginOptions()} next={`/checkout?tier=${tier}`} title="로그인하고 키트를 받아 보세요" /></div>;
  if (!canBuy(m)) return <div className="wrap page"><div className="empty"><p><b>아직 판매 전입니다.</b></p><p>판매를 시작하면 알려 드리겠습니다.</p><AlertButton kitId="nextjs" /></div></div>;
  const price = (await prices(await db()))[tier], mode = payMode(), l = LICENSES.find((x) => x.id === tier)!;
  return (
    <div className="wrap page narrow">
      <h1 className="solo-title">구매하기</h1>
      {MODE[mode] && <p className="notice">{MODE[mode]}</p>}
      <section className="box"><h2>Next.js 시작 키트</h2>
        <div className="seg" role="group" aria-label="라이선스">{LICENSES.map((x) => <Link key={x.id} href={`/checkout?tier=${x.id}`} replace scroll={false} aria-current={x.id === tier ? "true" : undefined}>{x.name}</Link>)}</div>
        <dl className="pairs"><div><dt>쓸 수 있는 곳</dt><dd>{l.scope}</dd></div><div><dt>받는 방법</dt><dd>결제 뒤 바로 내려받기</dd></div><div><dt>환불</dt><dd>내려받기 전, {REFUND_DAYS}일 안</dd></div><div className="sum"><dt>결제할 금액</dt><dd>{won(price)}</dd></div></dl>
        <PayButton tier={tier} practice={mode === "practice"} label={mode === "practice" ? "연습 결제하기" : `${TIER_NAME[tier]} 라이선스 결제하기`} />
      </section>
    </div>
  );
}
