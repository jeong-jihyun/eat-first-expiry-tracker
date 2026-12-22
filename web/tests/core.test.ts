import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProfile, cleanGithub, isProvider, safeNext } from "../lib/core.ts";
test("다른 사이트로 보내지 않는다", () => { for (const b of ["https://a.b", "//a.b", "/\\a.b", "/..//a.b", "/api/auth/google/start", null, 1]) assert.equal(safeNext(b), "/me", String(b)); assert.equal(safeNext("/kits/nextjs?x=1"), "/kits/nextjs?x=1"); });
test("GitHub 아이디", () => {
  for (const [i, o] of [["https://github.com/jeong-jihyun", "jeong-jihyun"], ["@abc", "abc"], ["https://github.com/abc/repo", "abc"], [" abc ", "abc"]]) assert.equal(cleanGithub(i), o);
  const e = (github: string) => checkProfile({ name: "가", email: "", github }).github;
  assert.equal(e("a-b1"), undefined); assert.equal(e(""), undefined); for (const b of ["-a", "a-", "a--b", "한글", "a".repeat(40), "a b"]) assert.ok(e(b), b);
});
test("이름과 이메일", () => { assert.deepEqual(Object.keys(checkProfile({ name: "", email: "a@b", github: "" })), ["name", "email"]); assert.deepEqual(checkProfile({ name: "가", email: "a@b.co", github: "" }), {}); });
test("로그인 종류", () => { assert.ok(isProvider("kakao")); assert.ok(!isProvider("__proto__")); });
