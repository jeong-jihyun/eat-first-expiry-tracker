import { AccessButton, SponsorButton } from "@/components/admin";
import { accessTodo, day, TIER_NAME, type Access, type Order } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { inviteReady } from "@/lib/server/github";
import { requireMaker } from "@/lib/server/guard";
import type { Member } from "@/lib/server/store";
export default async function Buyers() {
  await requireMaker();
  const d = await db(), [orders, acc, users] = await Promise.all([d.list<Order>("flk_orders", { in: { status: ["paid", "refunded"] }, order: "paid_at" }), d.list<Access>("flk_access"), d.list<Member & { created_at: string }>("flk_users", { order: "created_at" })]);
  const by = new Map(users.map((u) => [u.id, u])), t = accessTodo(orders, acc, new Map(users.map((u) => [u.id, u.github]))), on = inviteReady(), live = acc.filter((a) => !a.revoked_at), bought = new Map<string, string[]>();
  for (const o of orders) if (o.user_id && o.status === "paid") bought.set(o.user_id, [...(bought.get(o.user_id) ?? []), TIER_NAME[o.tier]]);
  return <><h1 className="solo-title">구매자</h1><div className="two"><div className="flow">
    {t.revoke.length > 0 && <section className="box"><h2>환불했는데 접근이 남은 사람</h2><ul className="rows plain-rows">{t.revoke.map(({ order: o, access: a, shared }) => <li key={o.id}><div><span><b>{a.github}</b><small>{day(o.refunded_at!)} 환불{shared && ", 다른 구매가 있어 권한은 남습니다"}</small></span></div>{on && <AccessButton id={o.id} act="revoke" />}<AccessButton id={o.id} act="revoke" hand /></li>)}</ul></section>}
    <section className="box"><h2>저장소에 초대할 사람</h2>{t.invite.length ? <ul className="rows plain-rows">{t.invite.map((o) => <li key={o.id}><div><span><b>{by.get(o.user_id!)?.github}</b><small>{by.get(o.user_id!)?.name}, {TIER_NAME[o.tier]}</small></span></div>{on && <AccessButton id={o.id} act="invite" />}<AccessButton id={o.id} act="invite" hand /></li>)}</ul> : <p>초대가 빠진 사람이 없습니다.</p>}{t.noGithub.length > 0 && <p className="hint">GitHub 아이디를 적지 않은 구매 {t.noGithub.length}건은 압축 파일로만 받습니다.</p>}</section>
    <section className="box"><h2>회원 {users.length}명</h2><ul className="rows plain-rows">{users.slice(0, 100).map((u) => <li key={u.id}><div><span><b>{u.name}{u.role === "maker" && " (제작자)"}</b><small>{bought.has(u.id) ? `${bought.get(u.id)!.join(", ")} 라이선스` : "구매 없음"}{u.github && `, ${u.github}`}</small></span>{u.sponsor && <em className="state">후원자</em>}</div><SponsorButton id={u.id} on={u.sponsor} /></li>)}</ul>{users.length > 100 && <p className="hint">최근 가입한 100명입니다.</p>}</section></div>
    <section className="box"><h2>저장소 초대</h2><dl className="pairs"><div><dt>GitHub 연결</dt><dd className={on ? "" : "off"}>{on ? "연결됨" : "연결 안 됨"}</dd></div><div><dt>지금 초대된 사람</dt><dd>{new Set(live.map((a) => a.github.toLowerCase())).size}명</dd></div></dl><p className="hint">키트는 압축 파일로 전달합니다. 저장소 초대는 조직이 소유한 비공개 저장소를 연결했을 때만 됩니다. 개인 저장소에 초대하면 구매자가 코드를 고칠 수 있어 막아 두었습니다.</p></section></div></>;
}
