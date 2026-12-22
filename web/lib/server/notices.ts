import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import type { Order } from "../rules.ts";
import type { Db } from "./db.ts";
import type { Member } from "./store.ts";

export type Audience = "buyers" | "sponsors" | "waiting";
export const AUDIENCE_NAME: Record<Audience, string> = { buyers: "구매자 전체", sponsors: "후원자", waiting: "출시 알림 신청자" };
export type Notice = { id: string; security: boolean; audience: Audience; version: string; title: string; body: string; created_at: string };

export async function recipients(db: Db, a: Audience): Promise<Member[]> {
  if (a === "sponsors") return db.list<Member>("flk_users", { eq: { sponsor: true } });
  const ids = a === "buyers" ? (await db.list<Order>("flk_orders", { in: { status: ["paid"] } }, "user_id")).map((o) => o.user_id) : (await db.list<{ user_id: string }>("flk_alerts", {}, "user_id")).map((x) => x.user_id);
  const uniq = [...new Set(ids.filter((x): x is string => Boolean(x)))], out: Member[] = [];
  for (let i = 0; i < uniq.length; i += 100) out.push(...(await db.list<Member>("flk_users", { in: { id: uniq.slice(i, i + 100) } })));
  return out;
}
/** 이 회원에게 보여 줄 소식. 화면에는 메일과 상관없이 항상 보인다. */
export async function noticesFor(db: Db, m: Member, bought: boolean, waiting: boolean) {
  const a = [bought && "buyers", m.sponsor && "sponsors", waiting && "waiting"].filter(Boolean) as string[];
  const l = a.length ? await db.list<Notice>("flk_notices", { in: { audience: a }, order: "created_at", limit: 20 }) : [];
  return l.sort((x, y) => Number(y.security) - Number(x.security) || y.created_at.localeCompare(x.created_at)).slice(0, 5);
}

const user = () => process.env.GMAIL_USER?.trim(), pass = () => process.env.GMAIL_APP_PASSWORD?.trim();
export const mailReady = () => Boolean(user() && pass());
const BATCH = 10; // 한 번 누를 때 보내는 수 (분당 제한)
export async function sendMails(db: Db, n: Notice, site: string, transport?: Transporter): Promise<{ sent: number; failed: number; left: number }> {
  const t = transport ?? nodemailer.createTransport({ service: "gmail", auth: { user: user(), pass: pass() } });
  const done = new Set((await db.list<{ user_id: string }>("flk_notice_mails", { eq: { notice_id: n.id } }, "user_id")).map((x) => x.user_id));
  const todo = (await recipients(db, n.audience)).filter((m) => m.email && !done.has(m.id));
  let sent = 0, failed = 0;
  for (const m of todo.slice(0, BATCH)) {
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) try { await t.sendMail({ from: { name: "첫줄키트", address: user() ?? "test@example.com" }, to: m.email!, subject: `${n.security ? "[보안] " : ""}${n.title}`, text: `${m.name}님,\n\n${n.body}\n\n자세히 보기: ${site}/library\n받는 주소 바꾸기: ${site}/me` }); ok = true; } catch { await new Promise((r) => setTimeout(r, 300 * (i + 1))); }
    if (ok) { sent++; await db.upsert("flk_notice_mails", [{ notice_id: n.id, user_id: m.id }], "notice_id,user_id"); } else failed++;
  }
  return { sent, failed, left: todo.length - sent };
}
