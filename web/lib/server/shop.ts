import "server-only";
import { createHash } from "node:crypto";
import { blockers, compareVersion, parseResult, refundCheck, upgradeSteps, type Mode, type Order, type Result, type Tier, type VersionStatus } from "../rules.ts";
import type { Db } from "./db.ts";
import { gatewayFor, PayError, type Gateway, type Payment } from "./payments.ts";
import type { Member } from "./store.ts";

export type Version = { version: string; status: VersionStatus; commit_sha: string; changes: string; breaking: string; upgrade: string; result: Result; checked_at: string; released_at: string | null; public_at: string | null };
export const log = (db: Db, actor: string, action: string, target = "", detail = "") => db.insert("flk_log", { actor, action, target, detail: detail.slice(0, 500) });
const now = () => new Date().toISOString();

/* ---------- 주문 ---------- */
export async function prices(db: Db) { return Object.fromEntries((await db.list<{ id: Tier; price: number }>("flk_tiers")).map((t) => [t.id, t.price])) as Record<Tier, number>; }
export async function createOrder(db: Db, m: Member, tier: Tier, mode: Mode): Promise<Order> {
  return db.insert<Order>("flk_orders", { id: `flk_${crypto.randomUUID().replaceAll("-", "")}`, user_id: m.id, tier, amount: (await prices(db))[tier], mode });
}
export async function getOrder(db: Db, id: string): Promise<Order | null> { return (await db.list<Order>("flk_orders", { eq: { id }, limit: 1 }))[0] ?? null; }
const same = (o: Order, p: Payment) => { if (p.orderId !== o.id || p.totalAmount !== o.amount) throw new PayError("MISMATCH", "결제 정보가 주문과 다릅니다"); };

/** 결제 승인. 주소에 적힌 금액은 비교에만 쓰고, 승인은 주문할 때 저장한 금액으로 요청한다. */
export async function confirmOrder(db: Db, userId: string, i: { orderId: string; paymentKey: string; amount: number }, gate: (m: Mode) => Gateway = gatewayFor): Promise<Order> {
  const o = await getOrder(db, i.orderId);
  if (!o || o.user_id !== userId) throw new PayError("NOT_FOUND", "주문을 찾을 수 없습니다");
  if (o.amount !== i.amount) throw new PayError("AMOUNT", "결제 금액이 주문 금액과 다릅니다");
  if (o.status !== "pending") {
    if (o.payment_key === i.paymentKey && o.status !== "failed") return o; // 새로고침, 또는 알림이 먼저 도착한 경우
    throw new PayError("HANDLED", "이미 처리된 주문입니다");
  }
  const p = await gate(o.mode).confirm({ paymentKey: i.paymentKey, orderId: o.id, amount: o.amount });
  same(o, p);
  if (p.status !== "DONE") throw new PayError("NOT_DONE", "결제가 아직 끝나지 않았습니다");
  await db.update("flk_orders", { eq: { id: o.id, status: "pending" } }, { status: "paid", payment_key: p.paymentKey, paid_at: p.approvedAt ?? now() });
  return (await getOrder(db, o.id))!;
}
/** 토스 알림. 누구나 꾸며 보낼 수 있으므로 내용은 믿지 않고 결제사에 다시 물어본 결과만 반영한다. */
export async function applyWebhook(db: Db, gateway: Gateway, body: any): Promise<"applied" | "skipped"> {
  const key = body?.data?.paymentKey, id = body?.data?.orderId;
  if (body?.eventType !== "PAYMENT_STATUS_CHANGED" || typeof key !== "string" || !/^[\w-]{1,200}$/.test(key) || typeof id !== "string") return "skipped";
  const o = await getOrder(db, id); // 우리 주문이 아니면 결제사에 묻지도 않는다
  if (!o || o.mode === "practice" || (o.payment_key && o.payment_key !== key)) return "skipped";
  const p = await gateway.get(key); same(o, p);
  const set = async (from: string[], patch: object) => ((await db.update("flk_orders", { eq: { id: o.id }, in: { status: from } }, patch)).length ? "applied" : "skipped") as "applied" | "skipped";
  if (p.status === "DONE") return set(["pending", "failed"], { status: "paid", payment_key: key, paid_at: p.approvedAt ?? now() });
  if (p.status === "CANCELED") return set(["pending", "paid", "refunding"], { status: "refunded", payment_key: key, paid_at: o.paid_at ?? p.approvedAt ?? now(), refunded_at: now() });
  if (p.status === "ABORTED" || p.status === "EXPIRED") return set(["pending"], { status: "failed" });
  return "skipped";
}
/** 환불. 먼저 '환불 중'으로 잠가서 그 사이에 내려받지 못하게 한다. 결과를 모르면 잠근 채로 두고 다시 누르게 한다. */
export async function refund(db: Db, orderId: string, by: { userId?: string; maker?: boolean; reason: string }, gate: (m: Mode) => Gateway = gatewayFor): Promise<{ ok: boolean; message: string }> {
  const o = await getOrder(db, orderId);
  if (!o || (!by.maker && o.user_id !== by.userId)) return { ok: false, message: "주문을 찾을 수 없습니다" };
  if (o.status === "refunded") return { ok: true, message: "이미 환불했습니다" };
  if (o.status !== "refunding") {
    if (o.status !== "paid") return { ok: false, message: "환불할 수 없는 상태입니다" };
    if (!by.maker) { const c = refundCheck(o); if (!c.ok) return { ok: false, message: c.why }; }
    const locked = await db.update("flk_orders", { eq: { id: o.id, status: "paid" }, isNull: by.maker ? [] : ["downloaded_at"] }, { status: "refunding", refund_reason: by.reason.slice(0, 200) });
    if (!locked.length) return { ok: false, message: "그 사이에 주문 상태가 바뀌었습니다. 화면을 새로 고쳐 주세요" };
  }
  try {
    const p = await gate(o.mode).cancel(o, o.refund_reason ?? by.reason); same(o, p);
    if (p.status !== "CANCELED") throw new PayError("NOT_CANCELED", "환불이 끝나지 않았습니다", false);
    await db.update("flk_orders", { eq: { id: o.id, status: "refunding" } }, { status: "refunded", refunded_at: now() });
    return { ok: true, message: "환불했습니다" };
  } catch (e) {
    if (e instanceof PayError && e.code === "ALREADY_CANCELED_PAYMENT") { await db.update("flk_orders", { eq: { id: o.id, status: "refunding" } }, { status: "refunded", refunded_at: now() }); return { ok: true, message: "환불했습니다" }; }
    if (e instanceof PayError && e.known) { await db.update("flk_orders", { eq: { id: o.id, status: "refunding" } }, { status: "paid", refund_reason: null }); return { ok: false, message: `환불하지 못했습니다. ${e.message}` }; }
    return { ok: false, message: "환불 결과를 아직 확인하지 못했습니다. 잠시 뒤 다시 눌러 주세요. 두 번 환불되지 않습니다" };
  }
}

/* ---------- 버전과 내려받기 ---------- */
export const versions = async (db: Db) => (await db.list<Version>("flk_versions")).sort((a, b) => compareVersion(b.version, a.version));
/** 구매자에게 보이는 버전. 후원자는 먼저 본다. */
export const visible = (all: Version[], m: Pick<Member, "role" | "sponsor">, at = Date.now()) => all.filter((v) => (v.status === "selling" || v.status === "old") && (m.role === "maker" || m.sponsor || (v.public_at && Date.parse(v.public_at) <= at)));
export async function download(db: Db, m: Member, orderId: string, version: string, agreed: boolean): Promise<{ name: string; data: Buffer } | { error: string; status: number }> {
  const o = await getOrder(db, orderId);
  if (!o || o.user_id !== m.id) return { error: "주문을 찾을 수 없습니다", status: 404 };
  if (o.status !== "paid") return { error: "환불했거나 결제가 끝나지 않은 주문입니다", status: 403 };
  if (!visible(await versions(db), m).some((v) => v.version === version)) return { error: "받을 수 없는 버전입니다", status: 404 };
  if (!o.downloaded_at && !agreed) return { error: "환불 안내를 먼저 확인해 주세요", status: 409 };
  const f = (await db.list<{ name: string; data: string; sha256: string }>("flk_files", { eq: { version }, limit: 1 }))[0];
  if (!f) return { error: "판매 파일을 찾을 수 없습니다", status: 404 };
  const data = Buffer.from(f.data, "base64");
  if (createHash("sha256").update(data).digest("hex") !== f.sha256) return { error: "파일이 손상되어 보내지 않았습니다", status: 500 };
  if (!o.downloaded_at) { // 환불과 동시에 눌러도 한쪽만 된다
    const marked = await db.update("flk_orders", { eq: { id: o.id, status: "paid" }, isNull: ["downloaded_at"] }, { downloaded_at: now() });
    if (!marked.length && (await getOrder(db, o.id))?.status !== "paid") return { error: "환불 중인 주문입니다", status: 409 };
  }
  return { name: f.name, data };
}
/** 키트 저장소의 자동 검사가 보낸 결과를 받는다. 통과 여부는 보낸 쪽 말이 아니라 여기서 다시 판단한다. */
export async function receive(db: Db, body: any, sha: string): Promise<{ status: string; reasons: string[] }> {
  let result = parseResult(body?.result);
  if (result.commit !== sha) throw new Error("검사한 커밋과 보낸 커밋이 다릅니다");
  const text = (k: string) => { const v = body?.[k] ?? ""; if (typeof v !== "string" || v.length > 20000) throw new Error(`${k} 값이 올바르지 않음`); return v.trim(); };
  const data = typeof body?.file === "string" ? Buffer.from(body.file, "base64") : Buffer.alloc(0);
  if (data.length > 3_000_000) throw new Error("파일이 너무 큽니다");
  const has = (n: string) => data.includes(`first-line-kit/${n}`);
  if (data.length && data.subarray(0, 4).toString("latin1") !== "PK\x03\x04") throw new Error("압축 파일이 아닙니다");
  result = { ...result, hasNotices: has("THIRD_PARTY_NOTICES.md") };
  const reasons = blockers(result);
  if (!data.length || !has("package.json")) reasons.push("판매 파일이 없습니다");
  const prev = (await versions(db)).find((v) => (v.status === "selling" || v.status === "old") && compareVersion(v.version, result.version) < 0);
  const upgrade = [...upgradeSteps(prev?.result.manifest ?? null, result.manifest), ...(text("upgrade") ? [text("upgrade")] : [])].join("\n");
  const status = await db.rpc<string>("flk_receive", {
    p_version: { version: result.version, status: reasons.length ? "blocked" : "ready", commit_sha: sha, changes: text("changes"), breaking: text("breaking"), upgrade, result, checked_at: result.checkedAt },
    p_file: reasons.length ? null : { name: `first-line-kit-${result.version}.zip`, size: data.length, sha256: createHash("sha256").update(data).digest("hex"), data: data.toString("base64") },
  });
  return { status, reasons };
}
