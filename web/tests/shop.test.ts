import { test, before } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import nodemailer from "nodemailer";
import { localDb } from "./local-db.mjs";
import { GOOD, result, SHA, zip } from "./sample.ts";
import type { Db } from "../lib/server/db.ts";
import { AUDIENCE, KIT_REPO, verifyAction } from "../lib/server/github.ts";
import { noticesFor, recipients, sendMails, type Notice } from "../lib/server/notices.ts";
import { PayError, payMode, practice, toss, type Gateway } from "../lib/server/payments.ts";
import { applyWebhook, confirmOrder, createOrder, download, getOrder, receive, refund, versions, visible } from "../lib/server/shop.ts";
import type { Member } from "../lib/server/store.ts";
import type { Mode, Order } from "../lib/rules.ts";

let db: Db & { pg: any }, buyer: Member, other: Member;
const join = async (name: string) => db.insert<Member>("flk_users", { name, email: `${name}@a.co`, github: null });
before(async () => { db = (await localDb()) as any; buyer = await join("kim"); other = await join("lee"); });
const pay = async (m: Member, mode: Mode = "practice") => { const o = await createOrder(db, m, "solo", mode); return confirmOrder(db, m.id, { orderId: o.id, paymentKey: `practice_${o.id}`, amount: o.amount }, () => practice); };
const code = (c: string) => (e: unknown) => e instanceof PayError && e.code === c;

test("브라우저 권한으로는 아무 표도 못 읽는다", async () => {
  for (const role of ["anon", "authenticated"]) { await db.pg.exec(`set role ${role}`); for (const t of ["users", "orders", "files", "versions", "tiers", "questions", "log", "access", "notices", "outside_sales", "notice_mails"]) await assert.rejects(db.pg.query(`select * from flk_${t}`), /permission denied/, `${role} ${t}`); for (const f of ["flk_release('0.1.0','x',0)", "flk_receive('{}','{}')", "flk_member('x')"]) await assert.rejects(db.pg.query(`select ${f}`), /permission denied/); await db.pg.exec("reset role; set role service_role"); }
});
test("구매: 서버 금액으로 주문하고, 바꾼 금액·남의 주문·가짜 키는 거절", async () => {
  const o = await createOrder(db, buyer, "team", "practice"); assert.equal(o.amount, 99000); assert.equal(o.status, "pending");
  const i = { orderId: o.id, paymentKey: `practice_${o.id}`, amount: 99000 };
  await assert.rejects(confirmOrder(db, buyer.id, { ...i, amount: 1 }), code("AMOUNT")); await assert.rejects(confirmOrder(db, other.id, i), code("NOT_FOUND")); await assert.rejects(confirmOrder(db, buyer.id, { ...i, paymentKey: "x" }), code("INVALID"));
  assert.equal((await getOrder(db, o.id))!.status, "pending");
  assert.equal((await confirmOrder(db, buyer.id, i)).status, "paid"); assert.equal((await confirmOrder(db, buyer.id, i)).status, "paid"); // 새로고침
  await assert.rejects(confirmOrder(db, buyer.id, { ...i, paymentKey: "y" }), code("HANDLED"));
});
test("검사 결과: 통과하면 배포 가능, 하나라도 어긋나면 막히고 파일도 남지 않는다", async () => {
  await assert.rejects(receive(db, { result: result(), file: GOOD }, "b".repeat(40)), /커밋/);
  await assert.rejects(receive(db, { result: result(), file: Buffer.from("txt").toString("base64") }, SHA), /압축 파일/);
  const leak = { ...result(), secrets: { files: 1, list: [{ file: "a.ts", line: 3, kind: "토스 시크릿 키" }] } };
  assert.equal((await receive(db, { result: leak, file: GOOD, changes: "- 첫 버전" }, SHA)).status, "blocked");
  assert.equal((await db.list("flk_files")).length, 0); assert.equal(await db.rpc("flk_release", { p_version: "0.1.0", p_changes: "x", p_sponsor_days: 0 }), false);
  assert.equal((await receive(db, { result: { ...result(), hasNotices: true }, file: zip("package.json") }, SHA)).reasons[0].startsWith("오픈소스 고지"), true); // 보낸 쪽 말은 믿지 않는다
  assert.equal((await receive(db, { result: result() }, SHA)).status, "blocked");
  assert.deepEqual(await receive(db, { result: result(), file: GOOD, changes: "- 첫 버전" }, SHA), { status: "ready", reasons: [] });
});
test("판매 시작, 지난 버전, 후원자 먼저", async () => {
  assert.equal(await db.rpc("flk_release", { p_version: "0.1.0", p_changes: " ", p_sponsor_days: 0 }), false);
  assert.equal(await db.rpc("flk_release", { p_version: "0.1.0", p_changes: "첫 버전", p_sponsor_days: 0 }), true);
  assert.equal((await receive(db, { result: result(), file: GOOD }, SHA)).status, "released"); assert.equal((await db.list("flk_files")).length, 1);
  await receive(db, { result: { ...result("0.2.0"), manifest: { env: ["A", "B"], migrations: ["0001_init.sql"], deps: { next: "16.5.3" } } }, file: GOOD, changes: "둘째", upgrade: "화면을 확인" }, SHA);
  await db.rpc("flk_release", { p_version: "0.2.0", p_changes: "둘째", p_sponsor_days: 7 });
  const all = await versions(db); assert.deepEqual(all.map((v) => [v.version, v.status]), [["0.2.0", "selling"], ["0.1.0", "old"]]); assert.equal(all[0].upgrade, "환경변수 추가: B\n화면을 확인");
  const see = (sponsor: boolean, at?: number) => visible(all, { role: "buyer", sponsor }, at)[0].version; assert.equal(see(false), "0.1.0"); assert.equal(see(true), "0.2.0"); assert.equal(see(false, Date.now() + 8 * 86400_000), "0.2.0");
});
test("내려받기: 산 사람만, 환불 안내에 동의해야, 받은 뒤에는 직접 환불 못 함", async () => {
  const o = await pay(buyer), got = (m: Member, v = "0.1.0", agree = true) => download(db, m, o.id, v, agree) as Promise<any>;
  assert.equal((await got(other)).status, 404); assert.equal((await got(buyer, "0.2.0")).status, 404); assert.equal((await got(buyer, "0.1.0", false)).status, 409); assert.equal((await getOrder(db, o.id))!.downloaded_at, null);
  assert.equal((await got(buyer)).data.toString("base64"), GOOD); assert.ok((await getOrder(db, o.id))!.downloaded_at); assert.ok((await got(buyer, "0.1.0", false)).data);
  assert.match((await refund(db, o.id, { userId: buyer.id, reason: "x" })).message, /내려받아/); assert.equal((await refund(db, o.id, { maker: true, reason: "x" })).ok, true); assert.equal((await got(buyer)).status, 403);
  const unpaid = await createOrder(db, buyer, "solo", "practice"); assert.equal(((await download(db, buyer, unpaid.id, "0.1.0", true)) as any).status, 403);
});
test("환불과 내려받기를 동시에 눌러도 한쪽만 된다", async () => {
  for (let i = 0; i < 20; i++) { const o = await pay(buyer), jobs = [() => refund(db, o.id, { userId: buyer.id, reason: "x" }), () => download(db, buyer, o.id, "0.1.0", true)]; const r = await Promise.all((i % 2 ? jobs.reverse() : jobs).map((f) => f())) as any[], refunded = r.some((x) => x.ok === true), got = r.some((x) => x.data); assert.ok(refunded !== got, JSON.stringify({ refunded, got })); }
});
test("환불: 거절은 되돌리고, 결과를 모르면 잠근 채 다시 확인한다", async () => {
  const gate = (cancel: () => Promise<any>): (() => Gateway) => () => ({ ...practice, cancel }), by = { userId: buyer.id, reason: "x" };
  let o = await pay(buyer); assert.equal((await refund(db, o.id, { userId: other.id, reason: "x" })).ok, false);
  assert.equal((await refund(db, o.id, by, gate(async () => { throw new PayError("NO", "거절", true); }))).ok, false); assert.equal((await getOrder(db, o.id))!.status, "paid");
  assert.equal((await refund(db, o.id, by, gate(async () => { throw new PayError("NO_ANSWER", "x", false); }))).ok, false); assert.equal((await getOrder(db, o.id))!.status, "refunding");
  assert.equal(((await download(db, buyer, o.id, "0.1.0", true)) as any).status, 403); assert.equal((await refund(db, o.id, by)).ok, true); assert.equal((await getOrder(db, o.id))!.status, "refunded");
  o = await pay(buyer); assert.equal((await refund(db, o.id, by, gate(async () => { throw new PayError("ALREADY_CANCELED_PAYMENT", "x", true); }))).ok, true);
});
test("토스 알림: 다시 물어본 결과만 반영하고 여러 번 와도 같다", async () => {
  const o = await createOrder(db, buyer, "solo", "test"), p = { paymentKey: "tk1", orderId: o.id, status: "DONE", totalAmount: o.amount, approvedAt: "2026-12-22T12:00:00+09:00" };
  let asked = 0; const g = (x: object): Gateway => ({ ...practice, get: async () => { asked++; return { ...p, ...x }; } }), hook = (orderId = o.id, paymentKey = "tk1") => ({ eventType: "PAYMENT_STATUS_CHANGED", data: { paymentKey, orderId, status: "DONE" } });
  assert.equal(await applyWebhook(db, g({}), hook("없는 주문")), "skipped"); assert.equal(await applyWebhook(db, g({}), null), "skipped"); assert.equal(asked, 0);
  await assert.rejects(applyWebhook(db, g({ totalAmount: 1 }), hook()), code("MISMATCH")); assert.equal(await applyWebhook(db, g({ status: "ABORTED" }), hook()), "applied"); assert.equal(await applyWebhook(db, g({}), hook()), "applied"); assert.equal(await applyWebhook(db, g({}), hook()), "skipped"); assert.equal((await getOrder(db, o.id))!.status, "paid");
  assert.equal(await applyWebhook(db, g({}), hook(o.id, "다른키")), "skipped"); assert.equal(await applyWebhook(db, g({ status: "CANCELED" }), hook()), "applied"); assert.equal(await applyWebhook(db, g({}), hook()), "skipped"); assert.equal((await getOrder(db, o.id))!.status, "refunded");
});
test("토스 요청 모양과 키 종류", async () => {
  const real = fetch, calls: any[] = []; process.env.TOSS_SECRET_KEY = "test_sk_x"; process.env.TOSS_CLIENT_KEY = "test_ck_x"; assert.equal(payMode(), "test");
  try {
    globalThis.fetch = (async (u: any, i: any) => { calls.push([u, i]); return Response.json({ paymentKey: "k", orderId: "o", status: "DONE", totalAmount: 1, approvedAt: null }); }) as any;
    await toss.confirm({ paymentKey: "k", orderId: "o", amount: 1 }); assert.equal(calls[0][0], "https://api.tosspayments.com/v1/payments/confirm"); assert.equal(calls[0][1].headers.Authorization, `Basic ${Buffer.from("test_sk_x:").toString("base64")}`); assert.equal(calls[0][1].headers["Idempotency-Key"], "confirm-o");
    globalThis.fetch = (async () => Response.json({ code: "X", message: "m" }, { status: 500 })) as any; await assert.rejects(toss.get("k"), (e: any) => e.known === false);
    globalThis.fetch = (async () => Response.json({ code: "X", message: "m" }, { status: 400 })) as any; await assert.rejects(toss.cancel({ payment_key: "k", id: "o" } as Order, "r"), (e: any) => e.known === true);
  } finally { globalThis.fetch = real; }
  process.env.TOSS_SECRET_KEY = "live_sk_x"; process.env.TOSS_CLIENT_KEY = "live_ck_x"; assert.equal(payMode(), "practice"); process.env.SALES_OPEN = "1"; assert.equal(payMode(), "live"); process.env.TOSS_CLIENT_KEY = "test_ck_x"; assert.equal(payMode(), "practice"); for (const k of ["SALES_OPEN", "TOSS_SECRET_KEY", "TOSS_CLIENT_KEY"]) delete process.env[k];
});
test("GitHub 서명: 우리 저장소 main에서 온 것만", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256"), base = { repository: KIT_REPO, ref: "refs/heads/main", event_name: "push", sha: SHA };
  const sign = (c: object = {}, aud = AUDIENCE, exp = "5m", iss = "https://token.actions.githubusercontent.com") => new SignJWT({ ...base, ...c }).setProtectedHeader({ alg: "RS256" }).setIssuer(iss).setAudience(aud).setExpirationTime(exp).sign(privateKey), v = (t: string) => verifyAction(t, publicKey as never);
  assert.equal(await v(await sign()), SHA);
  for (const t of [await sign({ repository: "evil/x" }), await sign({ ref: "refs/heads/x" }), await sign({ event_name: "pull_request" }), await sign({}, "다른곳"), await sign({}, AUDIENCE, "-1m"), await sign({}, AUDIENCE, "5m", "https://evil.com"), "x.y.z"]) await assert.rejects(v(t));
});
test("소식과 메일: 대상만, 두 번 보내지 않는다", async () => {
  const n = await db.insert<Notice>("flk_notices", { security: true, audience: "buyers", title: "t", body: "b" }); assert.deepEqual((await recipients(db, "buyers")).map((m) => m.name), ["kim"]);
  assert.equal((await noticesFor(db, buyer, true, false)).length, 1); assert.equal((await noticesFor(db, other, false, true)).length, 0); await assert.rejects(db.insert("flk_notices", { security: true, audience: "sponsors", title: "t", body: "b" }));
  const t = nodemailer.createTransport({ jsonTransport: true }); assert.deepEqual(await sendMails(db, n, "https://x", t as any), { sent: 1, failed: 0, left: 0 }); assert.equal((await sendMails(db, n, "https://x", t as any)).sent, 0);
});
test("탈퇴해도 주문 기록은 이름 없이 남는다", async () => { const m = await join("out"), o = await pay(m); await db.remove("flk_users", { eq: { id: m.id } }); assert.equal((await getOrder(db, o.id))!.user_id, null); });
