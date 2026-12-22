"use server";
import { revalidatePath } from "next/cache";
import { checkPrice, checkText, readGumroad, won, type Access, type Errors } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { expel, invite, inviteReady } from "@/lib/server/github";
import { requireMaker } from "@/lib/server/guard";
import { mailReady, sendMails, type Notice } from "@/lib/server/notices";
import { siteUrl } from "@/lib/server/oauth";
import { getOrder, log, refund } from "@/lib/server/shop";
import type { Member } from "@/lib/server/store";

export type State = { ok?: boolean; message?: string; errors?: Errors; values?: Record<string, string> };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").replaceAll("\r\n", "\n").trim();
const done = (message: string): State => { revalidatePath("/", "layout"); return { ok: true, message }; };
const bad = (message: string, values?: State["values"]): State => ({ ok: false, message, values });

export async function publish(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), v = { version: text(f, "version"), changes: text(f, "changes"), days: text(f, "days") };
  const errors = checkText(v, { changes: ["변경 기록을", 20000] });
  if (Object.keys(errors).length) return { errors, values: v };
  const d = await db(), days = v.days === "7" ? 7 : 0;
  if (!(await d.rpc<boolean>("flk_release", { p_version: v.version, p_changes: v.changes, p_sponsor_days: days }))) return bad("검사를 통과한 버전만 판매할 수 있습니다", v);
  await log(d, m.name, "판매 시작", v.version, days ? "후원자 먼저 7일" : "모두에게 바로");
  return done("판매 파일을 올렸습니다");
}
export async function answer(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), id = text(f, "id"), v = { answer: text(f, "answer"), reproduced: text(f, "reproduced") };
  const errors = checkText(v, { answer: ["답변을", 4000] });
  if (Object.keys(errors).length) return { errors, values: v };
  const d = await db(), r = await d.update<{ title: string }>("flk_questions", { eq: { id } }, { answer: v.answer, answered_at: new Date().toISOString(), reproduced: ["yes", "no"].includes(v.reproduced) ? v.reproduced : "unknown" });
  if (!r.length) return bad("문의를 찾을 수 없습니다", v);
  await log(d, m.name, "문의 답변", r[0].title);
  return done("답변을 저장했습니다");
}
export async function savePrices(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), v = { solo: text(f, "solo"), team: text(f, "team") }, errors: Errors = {};
  for (const k of ["solo", "team"] as const) if (checkPrice(v[k]) === null) errors[k] = "가격을 확인해 주세요. 0 이상 1억 이하 숫자만 됩니다";
  if (Object.keys(errors).length) return { errors, values: v };
  const d = await db();
  await d.upsert("flk_tiers", [{ id: "solo", price: checkPrice(v.solo) }, { id: "team", price: checkPrice(v.team) }], "id");
  await log(d, m.name, "가격 변경", "", `개인 ${won(checkPrice(v.solo)!)}, 팀 ${won(checkPrice(v.team)!)}`);
  return done("가격을 저장했습니다. 새 주문부터 적용됩니다");
}
export async function importSales(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), file = f.get("file");
  if (!(file instanceof File) || !file.size) return bad("CSV 파일을 골라 주세요");
  if (file.size > 3_000_000) return bad("3MB 이하 파일만 가져올 수 있습니다");
  try {
    const { sales, skipped } = readGumroad(await file.text()), d = await db();
    if (!sales.length) return bad("가져올 판매가 없습니다");
    await d.upsert("flk_outside_sales", sales, "id");
    await log(d, m.name, "판매 CSV 가져오기", "", `${sales.length}건`);
    return done(`판매 ${sales.length}건을 가져왔습니다${skipped ? `. 구매 번호가 없는 ${skipped}줄은 건너뛰었습니다` : ""}`);
  } catch (e) { return bad((e as Error).message.startsWith("flk_") ? "저장하지 못했습니다. 잠시 뒤 다시 해 주세요" : (e as Error).message); }
}
export async function makerRefund(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), id = text(f, "id"), d = await db(), r = await refund(d, id, { maker: true, reason: "판매자 환불" });
  if (!r.ok) return bad(r.message);
  await log(d, m.name, "환불", id, "판매자가 환불");
  return done(r.message);
}
export async function access(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), id = text(f, "id"), act = text(f, "act"), byHand = text(f, "hand") === "1", d = await db(), o = await getOrder(d, id);
  if (!o) return bad("주문을 찾을 수 없습니다");
  if (!byHand && !inviteReady()) return bad("GitHub가 연결되지 않았습니다");
  try {
    if (act === "invite") {
      const u = o.user_id ? (await d.list<Member>("flk_users", { eq: { id: o.user_id }, limit: 1 }))[0] : null;
      if (o.status !== "paid" || !u?.github) return bad("구매가 확인되고 GitHub 아이디가 있는 사람만 초대할 수 있습니다");
      if (!byHand) await invite(u.github);
      await d.upsert("flk_access", [{ order_id: id, github: u.github, invited_at: new Date().toISOString(), revoked_at: null }], "order_id");
      await log(d, m.name, byHand ? "초대함으로 표시" : "저장소 초대", u.github);
      return done(`${u.github}님을 초대했습니다`);
    }
    const [a] = await d.list<Access>("flk_access", { eq: { order_id: id }, isNull: ["revoked_at"], limit: 1 });
    if (!a) return bad("이미 내보냈습니다");
    const others = (await d.list<Access>("flk_access", { eq: { github: a.github }, isNull: ["revoked_at"] })).filter((x) => x.order_id !== id);
    if (!byHand && !others.length) await expel(a.github); // 다른 구매로도 초대돼 있으면 권한은 남기고 이 주문만 정리한다
    await d.update("flk_access", { eq: { order_id: id } }, { revoked_at: new Date().toISOString() });
    await log(d, m.name, byHand ? "내보냄으로 표시" : "저장소 접근 회수", a.github);
    return done(others.length ? `${a.github}님은 다른 구매가 있어 권한을 남겼습니다` : `${a.github}님을 내보냈습니다`);
  } catch (e) { return bad((e as Error).message); }
}
export async function setSponsor(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), d = await db(), on = text(f, "on") === "1", r = await d.update<Member>("flk_users", { eq: { id: text(f, "id") } }, { sponsor: on });
  if (!r.length) return bad("회원을 찾을 수 없습니다");
  await log(d, m.name, on ? "후원자로 표시" : "후원자 표시 해제", r[0].name);
  return done("저장했습니다");
}
export async function sendNotice(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), v = { audience: text(f, "audience"), version: text(f, "version"), title: text(f, "title"), body: text(f, "body"), security: text(f, "security") };
  const errors = checkText(v, { title: ["제목을", 100], body: ["내용을", 4000] });
  if (v.version && !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v.version)) errors.version = "버전 형식을 확인해 주세요. 예: 0.1.0";
  if (Object.keys(errors).length) return { errors, values: v };
  const security = v.security === "1", audience = security ? "buyers" : ["buyers", "sponsors", "waiting"].includes(v.audience) ? v.audience : "buyers"; // 보안 소식은 항상 구매자 전체에게
  const d = await db(); await d.insert("flk_notices", { security, audience, version: v.version, title: v.title, body: v.body });
  await log(d, m.name, security ? "보안 소식" : "소식", v.title);
  return done("소식을 올렸습니다. 받는 사람의 내 구매 화면에 보입니다");
}
export async function mailNotice(_: State, f: FormData): Promise<State> {
  const m = await requireMaker(), d = await db(), [n] = await d.list<Notice>("flk_notices", { eq: { id: text(f, "id") }, limit: 1 });
  if (!n) return bad("소식을 찾을 수 없습니다");
  if (!mailReady()) return bad("메일이 연결되지 않았습니다");
  const r = await sendMails(d, n, siteUrl());
  await log(d, m.name, "메일 발송", n.title, `성공 ${r.sent}, 실패 ${r.failed}, 남음 ${r.left}`);
  return r.failed ? bad(`${r.sent}명에게 보냈고 ${r.failed}명은 실패했습니다`) : done(`${r.sent}명에게 보냈습니다${r.left ? `. ${r.left}명이 남았습니다` : ""}`);
}
