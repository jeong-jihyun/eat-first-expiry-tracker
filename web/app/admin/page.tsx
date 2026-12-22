import Link from "next/link";
import type { Question } from "@/app/support/page";
import { accessTodo, minute, monthKey, STATUS_NAME, won, type Access, type Order } from "@/lib/rules";
import { blockers } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { inviteReady } from "@/lib/server/github";
import { requireMaker } from "@/lib/server/guard";
import { mailReady } from "@/lib/server/notices";
import { payMode } from "@/lib/server/payments";
import { versions } from "@/lib/server/shop";
import type { Member } from "@/lib/server/store";
export default async function Overview() {
  await requireMaker();
  const d = await db(), [all, qs, orders, acc, users, logs] = await Promise.all([versions(d), d.list<Question>("flk_questions", { isNull: ["answer"] }), d.list<Order>("flk_orders", { in: { status: ["paid", "refunding", "refunded"] } }), d.list<Access>("flk_access"), d.list<Member>("flk_users"), d.list<{ id: number; actor: string; action: string; target: string; at: string }>("flk_log", { order: "at", limit: 8 })]);
  const todo = accessTodo(orders, acc, new Map(users.map((u) => [u.id, u.github]))), cur = all.find((v) => v.status === "selling"), blocked = all.filter((v) => v.status === "blocked"), ready = all.filter((v) => v.status === "ready"), stuck = orders.filter((o) => o.status === "refunding");
  const month = monthKey(new Date().toISOString()), live = orders.filter((o) => o.mode === "live" && o.status === "paid" && monthKey(o.paid_at!) === month), trial = orders.filter((o) => o.mode !== "live").length;
  const jobs = [
    ...blocked.map((v) => ({ href: `/admin/versions/${v.version}`, title: `${v.version} 버전이 막혔습니다`, text: blockers(v.result)[0] ?? "판매 파일을 확인해 주세요", bad: true })),
    ...(stuck.length ? [{ href: "/admin/sales", title: `환불 결과를 모르는 주문 ${stuck.length}건`, text: "다시 확인해 주세요", bad: true }] : []),
    ...(todo.revoke.length ? [{ href: "/admin/buyers", title: `환불했는데 접근이 남은 사람 ${todo.revoke.length}명`, text: "저장소에서 내보내세요", bad: true }] : []),
    ...ready.map((v) => ({ href: `/admin/versions/${v.version}`, title: `${v.version} 버전을 판매할 수 있습니다`, text: "검사를 모두 통과했습니다", bad: false })),
    ...(qs.length ? [{ href: "/admin/support", title: `답을 기다리는 문의 ${qs.length}건`, text: qs[0].title, bad: false }] : []),
    ...(inviteReady() && todo.invite.length ? [{ href: "/admin/buyers", title: `초대할 구매자 ${todo.invite.length}명`, text: "저장소 초대가 빠졌습니다", bad: false }] : []),
  ];
  const mode = payMode(), links = [["결제", mode === "live" ? "실제 결제" : mode === "test" ? "토스 시험 결제" : "연습 결제", mode !== "practice"], ["메일", mailReady() ? "연결됨" : "연결 안 됨", mailReady()], ["저장소 초대", inviteReady() ? "연결됨" : "연결 안 됨", inviteReady()]] as const;
  return <><h1 className="solo-title">현황</h1><div className="two"><div className="flow">
    <section className="box"><h2>할 일</h2>{jobs.length ? <ul className="rows">{jobs.map((j) => <li key={j.title}><Link href={j.href}><span><b>{j.title}</b><small>{j.text}</small></span><em className={`state ${j.bad ? "s-실패" : ""}`}>{j.bad ? "급함" : "확인"}</em></Link></li>)}</ul> : <p>지금 할 일이 없습니다.</p>}</section>
    <section className="box"><h2>최근 기록</h2>{logs.length ? <ul className="log">{logs.map((l) => <li key={l.id}><b>{l.action}</b><span>{l.target.startsWith("flk_") ? `주문 ${l.target.slice(-6)}` : l.target}</span><small>{minute(l.at)}, {l.actor}</small></li>)}</ul> : <p>아직 기록이 없습니다.</p>}</section></div>
    <div className="flow"><section className="box"><h2>키트</h2><dl className="pairs"><div><dt>판매 중인 버전</dt><dd>{cur ? <Link href={`/admin/versions/${cur.version}`}>{cur.version}</Link> : "없음"}</dd></div><div><dt>최근 검사</dt><dd>{all[0] ? `${all[0].version} ${STATUS_NAME[all[0].status]}` : "없음"}</dd></div><div><dt>이번 달 판매</dt><dd>{live.length}건</dd></div><div><dt>이번 달 금액</dt><dd>{won(live.reduce((s, o) => s + o.amount, 0))}</dd></div><div><dt>시험 주문</dt><dd>{trial}건</dd></div><div><dt>회원</dt><dd>{users.length}명</dd></div></dl></section>
    <section className="box"><h2>연결 상태</h2><dl className="pairs">{links.map(([k, v, on]) => <div key={k}><dt>{k}</dt><dd className={on ? "" : "off"}>{v}</dd></div>)}</dl></section></div></div></>;
}
