import { test } from "node:test";
import assert from "node:assert/strict";
import { inDays, parseTyped, shift, daysLeft } from "../lib/dates.ts";
import { kindOf, usualPlace } from "../lib/foods.ts";
import { dueDate, read, sample, type Food } from "../lib/store.ts";
import { parseFeed, pick, SOURCES } from "../lib/news.ts";

test("날짜 숫자 읽기", () => {
  assert.equal(parseTyped("20270225"), "2027-02-25"); assert.equal(parseTyped("27.02.25"), "2027-02-25");
  for (const bad of ["0230", "20270231", "1332", "12", ""]) assert.equal(parseTyped(bad), null, bad);
  const near = inDays(10); assert.equal(parseTyped(near.slice(5).replace("-", "")), near);
  const past = inDays(-20); assert.equal(parseTyped(past.slice(5).replace("-", "")), past);
  assert.equal(shift("2026-12-31", 1), "2027-01-01"); assert.equal(daysLeft(inDays(64)), 64);
});
test("이름으로 그림과 자리 고르기", () => {
  assert.equal(kindOf("고기만두"), "만두"); assert.equal(kindOf("삼겹살"), "고기"); assert.equal(kindOf("어묵"), "그밖");
  assert.equal(usualPlace("고기만두"), "냉동"); assert.equal(usualPlace("두부"), "냉장"); assert.equal(usualPlace("신라면"), "실온"); assert.equal(usualPlace("이름모름"), null);
});
test("개봉하면 빠른 날을 따른다", () => {
  const f: Food = { id: 1, name: "우유", date: "2026-12-30", place: "냉장", memo: "", opened: "2026-12-23", within: 3 };
  assert.equal(dueDate(f), "2026-12-26"); assert.equal(dueDate({ ...f, within: 30 }), "2026-12-30"); assert.equal(dueDate({ ...f, opened: null }), "2026-12-30");
});
test("기록 복사와 되살리기", () => {
  const b = sample(); assert.deepEqual(read(JSON.stringify(b)), b);
  assert.equal(read("엉뚱한 글"), null); assert.equal(read(JSON.stringify(b).slice(0, -20)), null); assert.equal(read("{}"), null);
  assert.equal(read(JSON.stringify({ v: 1, foods: [{ id: 1, name: "x", date: "틀림" }] }))?.foods.length, 0);
});
test("뉴스 읽기와 고르기", () => {
  const item = (t: string, l: string, d: string) => `<item><title><![CDATA[${t}]]></title><link>${l}</link><pubDate>${d}</pubDate></item>`;
  const xml = `<rss><channel>${item("[보도참고] 겨울철 노로바이러스 식중독 주의", "https://www.mfds.go.kr/a?x=1&amp;y=2", "Mon, 21 Dec 2026 23:03:08 GMT")}${item("사랑의 연탄 나눔 자원봉사", "https://www.mfds.go.kr/b", "Mon, 21 Dec 2026 23:03:08 GMT")}${item("식품 나쁜 주소", "javascript:alert(1)", "Mon, 21 Dec 2026 23:03:08 GMT")}${item("식품 남의 주소", "https://evil.example/x", "Mon, 21 Dec 2026 23:03:08 GMT")}</channel></rss>`;
  const got = parseFeed(xml, SOURCES[0]);
  assert.equal(got.length, 2); assert.deepEqual(got[0], { title: "겨울철 노로바이러스 식중독 주의", url: "https://www.mfds.go.kr/a?x=1&y=2", source: "식품의약품안전처", date: "2026-12-22" });
  assert.deepEqual(pick(got).map((x) => x.title), ["겨울철 노로바이러스 식중독 주의"]);
});

import { reminderDays } from "../lib/reminders.ts";
import { korea, okEndpoint, readDays, readDevice } from "../lib/push-rules.ts";
test("알림 보낼 날", () => {
  const f = (date: string, x: object = {}): Food => ({ id: 1, name: "a", date, place: "냉장", memo: "", opened: null, within: null, ...x });
  const b = { v: 1 as const, next: 9, done: [], remind: [1, 3], foods: [f(inDays(5)), f(inDays(2)), f(inDays(-1)), f(inDays(30), { opened: inDays(0), within: 3 })] };
  assert.deepEqual(reminderDays(b), [inDays(0), inDays(1), inDays(2), inDays(4)]);
  assert.deepEqual(reminderDays({ ...b, remind: [] }), []);
});
test("알림 받을 기기 확인", () => {
  for (const u of ["https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/Q", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://sg2p.notify.windows.com/w/?token=1"]) assert.ok(okEndpoint(u), u);
  for (const u of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.kr/x", "https://127.0.0.1/x", "https://evilpush.apple.com.kr/", "https://fcm.googleapis.com:8443/x", "https://notpush.apple.com/", null, "x"]) assert.ok(!okEndpoint(u), String(u));
  assert.equal(readDevice({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "짧음", auth: "a" } }), null);
  assert.equal(readDays(["2026-02-30"]), null); assert.equal(readDays(["2026-12-23}),x"]), null); assert.deepEqual(readDays(["2026-12-23", "2026-12-23"]), ["2026-12-23"]);
  assert.deepEqual(korea(Date.parse("2026-12-22T23:00:00Z")), { day: "2026-12-23", hour: 8 });
});
