import { MailButton, NoticeForm } from "@/components/admin";
import { minute } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { requireMaker } from "@/lib/server/guard";
import { AUDIENCE_NAME, mailReady, recipients, type Audience, type Notice } from "@/lib/server/notices";
import { versions } from "@/lib/server/shop";
export default async function AdminNotices() {
  await requireMaker();
  const d = await db(), [list, mails, buyers, sponsors, waiting, all] = await Promise.all([d.list<Notice>("flk_notices", { order: "created_at", limit: 50 }), d.list<{ notice_id: string; user_id: string }>("flk_notice_mails"), recipients(d, "buyers"), recipients(d, "sponsors"), recipients(d, "waiting"), versions(d)]);
  const to: Record<Audience, typeof buyers> = { buyers, sponsors, waiting }, on = mailReady();
  return <><h1 className="solo-title">소식</h1><div className="two"><section className="box"><h2>새 소식</h2><NoticeForm count={{ buyers: buyers.length, sponsors: sponsors.length, waiting: waiting.length }} version={all.find((v) => v.status === "selling")?.version ?? ""} /></section>
    <section className="box"><h2>보낸 소식</h2>{!on && <p className="hint">메일이 연결되지 않아 지금은 내 구매 화면에만 보입니다.</p>}{list.length ? <div className="folds">{list.map((n) => { const sent = mails.filter((x) => x.notice_id === n.id), ids = new Set(sent.map((x) => x.user_id)), left = to[n.audience].filter((u) => u.email && !ids.has(u.id)).length; return <details key={n.id}><summary><span><b>{n.title}</b><small>{minute(n.created_at)}, {AUDIENCE_NAME[n.audience]}{sent.length > 0 && `, 메일 ${sent.length}명`}</small></span>{n.security && <em className="state s-실패">보안</em>}</summary><p className="pre">{n.body}</p>{on && left > 0 && <MailButton id={n.id} left={left} />}</details>; })}</div> : <p>아직 보낸 소식이 없습니다.</p>}</section></div></>;
}
