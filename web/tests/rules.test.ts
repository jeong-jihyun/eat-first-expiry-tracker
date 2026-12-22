import { test } from "node:test";
import assert from "node:assert/strict";
import { accessTodo, blockers, checkPrice, compareVersion, csvCell, day, judge, monthKey, parseCsv, parseResult, readGumroad, refundCheck, upgradeSteps, type Order } from "../lib/rules.ts";
import { result } from "./sample.ts";

test("배포 판단: 통과 수, 빌드, 비밀값, 라이선스 중 하나라도 어긋나면 막힘", () => {
  const ok = { ...result(), hasNotices: true };
  assert.deepEqual(blockers(ok), []);
  for (const bad of [{ tests: { passed: 26, total: 27 } }, { tests: { passed: 0, total: 0 } }, { build: { ok: false, seconds: 1 } }, { secrets: { files: 1, list: [{ file: "a", line: 1, kind: "k" }] } }, { licenses: { list: [] } }, { licenses: { list: [{ name: "x", version: "1", license: "GPL-3.0", result: "restricted" as const }] } }, { hasNotices: false }]) assert.equal(blockers({ ...ok, ...bad }).length, 1, JSON.stringify(bad));
  assert.deepEqual(blockers({ ...ok, firstRun: null, testPayments: false }), []); // 경고만
  assert.equal(judge({ ...ok, firstRun: null }).find((c) => c.name === "첫 실행")!.state, "경고");
});
test("검사 결과 모양이 틀리면 받지 않는다", () => {
  for (const bad of [null, {}, { ...result(), version: "1.0" }, { ...result(), commit: "zz" }, { ...result(), tests: { passed: -1, total: 1 } }, { ...result(), secrets: { files: 1, list: "x" } }]) assert.throws(() => parseResult(bad));
  assert.equal(parseResult({ ...result(), licenses: { list: [{ name: "a", version: "1", license: "?", result: "이상한 값" }] } }).licenses.list[0].result, "restricted");
});
test("버전 순서", () => assert.deepEqual(["0.10.0", "0.2.0", "1.0.0"].sort(compareVersion), ["0.2.0", "0.10.0", "1.0.0"]));
test("환불: 받기 전 7일 안만", () => {
  const paid_at = "2026-12-01T00:00:00Z", at = (d: number) => Date.parse(paid_at) + d * 86400_000, o = { status: "paid" as const, paid_at, downloaded_at: null };
  assert.ok(refundCheck(o, at(7)).ok); assert.ok(!refundCheck(o, at(7) + 1).ok); assert.ok(!refundCheck({ ...o, downloaded_at: paid_at }, at(1)).ok); assert.ok(!refundCheck({ ...o, status: "refunding" }, at(1)).ok);
});
test("한국 날짜", () => { assert.equal(day("2026-12-31T15:00:00Z"), "2027. 01. 01"); assert.equal(monthKey("2026-12-31T14:59:59Z"), "2026-12"); });
test("옮기는 법을 차이에서 뽑는다", () => {
  const a = { env: ["A", "B"], migrations: ["1.sql"], deps: { next: "16.0.0", old: "1" } }, b = { env: ["A", "C"], migrations: ["1.sql", "2.sql"], deps: { next: "16.1.0", jose: "6" } };
  assert.deepEqual(upgradeSteps(null, b), []); assert.deepEqual(upgradeSteps(a, a), []);
  assert.deepEqual(upgradeSteps(a, b), ["환경변수 추가: C", "더 쓰지 않는 환경변수: B", "데이터베이스에 차례로 실행: 2.sql", "라이브러리 변경: next 16.0.0 → 16.1.0, jose 6", "빠진 라이브러리: old", "npm install을 다시 실행"]);
});
test("Gumroad CSV", () => {
  assert.deepEqual(parseCsv('\uFEFFa,"b,""c"""\r\n"줄\n바꿈",2\n'), [["a", 'b,"c"'], ["줄\n바꿈", "2"]]); assert.throws(() => parseCsv('"a'));
  const csv = 'Purchase ID,Item Name,Buyer Name,Purchase Email,Buyer Email,Purchase Date,Sale Price ($),Refunded?,Fully Refunded?,Variants\nA1,Kit,Kim,KIM@a.co,,2026-12-01,29.0,0,0,Team\nA2,Kit,Lee,lee@a.co,,2026-12-02,19.0,1,1,(Personal)\nA1,Kit,Kim,kim@a.co,,2026-12-01,29.0,0,0,Team\nTotals,,,,,,48.0,,,\n';
  const r = readGumroad(csv); assert.equal(r.skipped, 1); assert.deepEqual(r.sales.map((s) => [s.id, s.tier, s.email, s.refunded]), [["A1", "team", "kim@a.co", false], ["A2", "solo", "lee@a.co", true]]);
  assert.throws(() => readGumroad("a,b\n1,2"), /CSV 형식/); assert.throws(() => readGumroad(""), /CSV 형식/);
});
test("CSV 수식 막기", () => { assert.equal(csvCell("=1+1"), "\"'=1+1\""); assert.equal(csvCell('a"b'), '"a""b"'); });
test("가격", () => { assert.equal(checkPrice("39,000"), 39000); assert.equal(checkPrice("0"), 0); for (const b of ["", "-1", "1.5", "만원", "999999999"]) assert.equal(checkPrice(b), null, b); });
test("초대가 빠진 사람과 환불했는데 남은 사람", () => {
  const o = (id: string, user_id: string, status: string) => ({ id, user_id, status }) as Order, a = (order_id: string, github: string, revoked_at: string | null = null) => ({ order_id, github, invited_at: "", revoked_at });
  const t = accessTodo([o("1", "u1", "paid"), o("2", "u2", "paid"), o("3", "u3", "refunded"), o("4", "u4", "refunded"), o("5", "u5", "paid"), o("6", "u5", "refunded"), o("7", "u7", "refunded")], [a("2", "two"), a("3", "three"), a("4", "four", "x"), a("5", "Five"), a("6", "five")], new Map([["u1", "one"], ["u2", "two"], ["u5", "five"]]));
  assert.deepEqual(t.invite.map((x) => x.id), ["1"]); assert.deepEqual(t.revoke.map((x) => [x.order.id, x.shared]), [["3", false], ["6", true]]); assert.equal(t.noGithub.length, 0);
});
