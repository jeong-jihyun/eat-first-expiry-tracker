import type { Result } from "../lib/rules.ts";
export const SHA = "a".repeat(40);
export const result = (version = "0.1.0"): Result => ({ version, commit: SHA, node: "v24.0.0", checkedAt: "2026-12-22T10:00:00.000Z", tests: { passed: 27, total: 27 }, build: { ok: true, seconds: 5 }, secrets: { files: 60, list: [] }, licenses: { list: [{ name: "next", version: "16.5.3", license: "MIT", result: "ok" }, { name: "@img/sharp", version: "1.2.4", license: "LGPL-3.0-or-later", result: "review" }] }, firstRun: { ok: true, seconds: 31, commands: ["npm install", "npm run demo"] }, testPayments: true, hasNotices: false, manifest: { env: ["A"], migrations: ["0001_init.sql"], deps: { next: "16.5.3" } } });
export const zip = (...names: string[]) => Buffer.from(`PK\x03\x04${names.map((n) => `first-line-kit/${n}`).join("\0")}`, "latin1").toString("base64");
export const GOOD = zip("package.json", "THIRD_PARTY_NOTICES.md");
