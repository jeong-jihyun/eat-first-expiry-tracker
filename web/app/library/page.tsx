import type { Metadata } from "next";
import Link from "next/link";
import { LoginPanel } from "@/components/login-panel";
import { Notices } from "@/components/notices";
import { day, MODE_NAME, TIER_NAME, type Order } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { noticesFor } from "@/lib/server/notices";
import { currentMember, loginOptions } from "@/lib/server/session";
import { versions, visible } from "@/lib/server/shop";
import { store } from "@/lib/server/store";
export const metadata: Metadata = { title: "내 구매" };
const STATE: Record<string, string> = { paid: "이용 중", refunding: "환불 확인 중", refunded: "환불함" };
export default async function LibraryPage() {
  const m = await currentMember();
  if (!m) return <div className="wrap page"><LoginPanel options={loginOptions()} next="/library" title="로그인하고 구매한 키트를 확인하세요" /></div>;
  const d = await db(), [orders, all, alerts] = await Promise.all([d.list<Order>("flk_orders", { eq: { user_id: m.id }, in: { status: ["paid", "refunding", "refunded"] }, order: "created_at" }), versions(d), store().alerts(m.id)]);
  const news = await noticesFor(d, m, orders.some((o) => o.status === "paid"), alerts.length > 0), latest = visible(all, m)[0];
  return (
    <div className="wrap page"><div className="title-band"><div><h1>내 구매</h1><p>구매한 버전과 설치 안내를 보는 곳입니다.</p></div></div>
      <div className="flow">
        {orders.length ? <section className="box"><h2>키트</h2><ul className="rows">{orders.map((o) => <li key={o.id}><Link href={`/library/${o.id}`}><span><b>Next.js 시작 키트, {TIER_NAME[o.tier]}</b><small>{day(o.paid_at!)} 구매{o.mode !== "live" && `, ${MODE_NAME[o.mode]}`}{o.status === "paid" && latest && `, 최신 ${latest.version}`}</small></span><em className={`state ${o.status === "paid" ? "s-통과" : ""}`}>{STATE[o.status]}</em></Link></li>)}</ul></section>
          : <div className="empty"><img src="/art/gift.webp" width={213} height={160} alt="" /><p><b>아직 구매한 키트가 없습니다.</b></p><p>구매하면 내려받기와 설치 안내가 여기에 모입니다.</p><Link href="/kits" className="btn fit">키트 살펴보기</Link></div>}
        <Notices list={news} />
        <p className="hint">막히는 곳이 있으면 <Link href="/support">문의</Link>에 남겨 주세요.</p>
      </div>
    </div>
  );
}
