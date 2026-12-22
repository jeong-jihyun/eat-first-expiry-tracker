import { ImportForm, PriceForm, RefundButton } from "@/components/admin";
import { minute, MODE_NAME, TIER_NAME, won, type Order, type OutsideSale } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { requireMaker } from "@/lib/server/guard";
import { prices } from "@/lib/server/shop";
import type { Member } from "@/lib/server/store";
const STATE = { paid: ["결제함", "s-통과"], refunding: ["환불 확인 중", "s-실패"], refunded: ["환불함", ""] } as const;
export default async function Sales() {
  await requireMaker();
  const d = await db(), [orders, outside, users, price] = await Promise.all([d.list<Order>("flk_orders", { in: { status: ["paid", "refunding", "refunded"] }, order: "paid_at" }), d.list<OutsideSale>("flk_outside_sales", { order: "imported_at" }), d.list<Member>("flk_users"), prices(d)]);
  const who = new Map(users.map((u) => [u.id, u.name])), live = orders.filter((o) => o.mode === "live"), n = (t: string | null) => live.filter((o) => o.tier === t && o.status === "paid").length, out = (t: string | null) => outside.filter((o) => o.tier === t && !o.refunded).length;
  return <><h1 className="solo-title">판매</h1><div className="two"><div className="flow">
    <section className="box"><h2>라이선스별 판매</h2><div className="grid-table" role="table" aria-label="라이선스별 판매 수"><div role="row" className="gh"><span role="columnheader">종류</span><span role="columnheader">첫줄키트</span><span role="columnheader">Gumroad</span></div>
      {[["solo", "개인"], ["team", "팀"]].map(([k, l]) => <div role="row" key={k}><b role="rowheader">{l}</b><span role="cell">{n(k)}</span><span role="cell">{out(k)}</span></div>)}{out(null) > 0 && <div role="row"><b role="rowheader">종류 모름</b><span role="cell">0</span><span role="cell">{out(null)}</span></div>}<div role="row"><b role="rowheader">환불</b><span role="cell">{live.filter((o) => o.status === "refunded").length}</span><span role="cell">{outside.filter((o) => o.refunded).length}</span></div></div><p className="hint">시험 주문은 세지 않습니다.</p></section>
    <section className="box"><div className="title-row"><h2>주문</h2>{orders.length > 0 && <a className="btn small ghost" href="/api/admin/sales">CSV 내려받기</a>}</div>{orders.length ? <ul className="rows plain-rows">{orders.slice(0, 50).map((o) => <li key={o.id}><div><span><b>{o.user_id ? who.get(o.user_id) ?? "회원" : "탈퇴한 회원"}, {TIER_NAME[o.tier]}</b><small>{won(o.amount)}, {minute(o.paid_at!)}</small><small>{o.mode === "live" ? "" : `${MODE_NAME[o.mode]}, `}{o.downloaded_at ? "내려받음" : "아직 받지 않음"}</small></span><em className={`state ${STATE[o.status as "paid"][1]}`}>{STATE[o.status as "paid"][0]}</em></div>{o.status !== "refunded" && <RefundButton id={o.id} again={o.status === "refunding"} />}</li>)}</ul> : <p>아직 주문이 없습니다.</p>}{orders.length > 50 && <p className="hint">최근 50건입니다. 전체는 CSV로 받을 수 있습니다.</p>}</section></div>
    <div className="flow"><section className="box"><h2>가격</h2><PriceForm solo={price.solo} team={price.team} /></section><section className="box"><h2>Gumroad 판매 가져오기</h2><p>같은 파일을 다시 가져와도 두 번 세지 않습니다. 지금 {outside.length}건이 들어 있습니다.</p><ImportForm /></section></div></div></>;
}
