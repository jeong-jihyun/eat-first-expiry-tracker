// 자동 점검용 데이터베이스. 실제와 같은 supabase/*.sql을 실행하고 service_role 권한으로만 쓴다. 끄면 사라진다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../supabase");

export async function localDb() {
  const pg = new PGlite();
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; grant usage on schema public to anon, authenticated, service_role;");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await pg.exec(fs.readFileSync(path.join(dir, f), "utf8"));
  // 화면 점검용: 이 글자로 시작하는 이름으로 가입하면 제작자가 된다
  if (process.env.TEST_MAKER) await pg.exec(`create function test_maker() returns trigger language plpgsql as $$ begin if new.name like '${process.env.TEST_MAKER.replaceAll("'", "")}%' then new.role := 'maker'; end if; return new; end $$; create trigger test_maker before insert on flk_users for each row execute function test_maker();`);
  await pg.exec("set role service_role");
  const id = (s) => { if (!/^[a-z_0-9]+$/.test(s)) throw new Error(`이름 오류 ${s}`); return `"${s}"`; };
  const where = (w = {}, start = 1) => {
    const p = [], c = [], add = (v) => { p.push(v); return `$${start + p.length - 1}`; };
    for (const [k, v] of Object.entries(w.eq ?? {})) c.push(`${id(k)}::text = ${add(String(v))}`);
    for (const [k, v] of Object.entries(w.in ?? {})) c.push(`${id(k)}::text = any(${add(v)}::text[])`);
    for (const k of w.isNull ?? []) c.push(`${id(k)} is null`);
    return { sql: c.length ? `where ${c.join(" and ")}` : "", p };
  };
  const rows = async (sql, p = []) => (await pg.query(sql, p)).rows.map((r) => r.j);
  const cols = (o) => Object.keys(o).map(id).join(", ");
  return {
    pg,
    async list(t, w = {}, columns = "*") { const q = where(w); return rows(`select to_jsonb(x) as j from (select ${columns === "*" ? "*" : columns.split(",").map((c) => id(c.trim())).join(",")} from ${id(t)} ${q.sql} ${w.order ? `order by ${id(w.order)} desc nulls first` : ""} ${w.limit ? `limit ${Number(w.limit)}` : ""}) x`, q.p); },
    async insert(t, row) { return (await rows(`insert into ${id(t)} (${cols(row)}) select ${cols(row)} from jsonb_populate_record(null::${id(t)}, $1::jsonb) returning to_jsonb(${id(t)}) as j`, [JSON.stringify(row)]))[0]; },
    async upsert(t, list, key) { for (const row of list) await pg.query(`insert into ${id(t)} (${cols(row)}) select ${cols(row)} from jsonb_populate_record(null::${id(t)}, $1::jsonb) on conflict (${key.split(",").map(id).join(",")}) do update set ${Object.keys(row).map((k) => `${id(k)} = excluded.${id(k)}`).join(", ")}`, [JSON.stringify(row)]); },
    async update(t, w, patch) { const q = where(w, 2); return rows(`update ${id(t)} set ${Object.keys(patch).map((k) => `${id(k)} = (select ${id(k)} from jsonb_populate_record(null::${id(t)}, $1::jsonb))`).join(", ")} ${q.sql} returning to_jsonb(${id(t)}) as j`, [JSON.stringify(patch), ...q.p]); },
    async remove(t, w) { const q = where(w); await pg.query(`delete from ${id(t)} ${q.sql}`, q.p); },
    async rpc(name, args) { const k = Object.keys(args); return (await pg.query(`select ${id(name)}(${k.map((x, i) => `${x} => $${i + 1}`).join(", ")}) as j`, k.map((x) => (args[x] !== null && typeof args[x] === "object" ? JSON.stringify(args[x]) : args[x])))).rows[0]?.j ?? null; },
  };
}
