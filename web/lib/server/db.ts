import "server-only";
import { createClient } from "@supabase/supabase-js";

// 표를 읽고 쓰는 가장 작은 도구. 실제로는 Supabase, 자동 점검에서는 내 컴퓨터 안의 Postgres(PGlite)를 쓴다.
export type Where = { eq?: Record<string, string | boolean>; in?: Record<string, string[]>; isNull?: string[]; order?: string; limit?: number };
export interface Db {
  list<T>(table: string, w?: Where, columns?: string): Promise<T[]>; // order는 늦은 것부터
  insert<T>(table: string, row: object): Promise<T>;
  upsert(table: string, rows: object[], key: string): Promise<void>;
  update<T>(table: string, w: Where, patch: object): Promise<T[]>;
  remove(table: string, w: Where): Promise<void>;
  rpc<T>(name: string, args: object): Promise<T>;
}
const PAGE = 1000; // Supabase는 한 번에 1,000줄까지만 준다

export function supabaseDb(url: string, key: string): Db {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = <T>(where: string, r: { data: unknown; error: { message: string } | null }) => { if (r.error) throw new Error(`${where}: ${r.error.message}`); return r.data as T; };
  const apply = (q: any, w: Where = {}) => {
    for (const [k, v] of Object.entries(w.eq ?? {})) q = q.eq(k, v);
    for (const [k, v] of Object.entries(w.in ?? {})) q = q.in(k, v);
    for (const k of w.isNull ?? []) q = q.is(k, null);
    return q;
  };
  return {
    async list<T>(t: string, w: Where = {}, columns = "*") {
      const out: T[] = [];
      for (;;) {
        const size = Math.min(PAGE, (w.limit ?? Infinity) - out.length);
        let q = apply(db.from(t).select(columns), w);
        if (w.order) q = q.order(w.order, { ascending: false });
        const rows = ok<T[]>(t, await q.range(out.length, out.length + size - 1));
        out.push(...rows);
        if (rows.length < size || out.length >= (w.limit ?? Infinity)) return out;
      }
    },
    async insert<T>(t: string, row: object) { return ok<T>(t, await db.from(t).insert(row).select().single()); },
    async upsert(t, rows, key) { for (let i = 0; i < rows.length; i += 500) ok(t, await db.from(t).upsert(rows.slice(i, i + 500), { onConflict: key })); },
    async update<T>(t: string, w: Where, patch: object) { return ok<T[]>(t, await apply(db.from(t).update(patch), w).select()); },
    async remove(t, w) { ok(t, await apply(db.from(t).delete(), w)); },
    async rpc<T>(name: string, args: object) { return ok<T>(name, await db.rpc(name, args as never)); },
  };
}
const useLocal = () => process.env.STORE === "memory" && !process.env.VERCEL;
export const dbReady = () => useLocal() || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
const g = globalThis as unknown as { __flkDb?: Promise<Db> };
export const db = (): Promise<Db> => (g.__flkDb ??= useLocal()
  ? import(/* turbopackIgnore: true */ `${process.cwd()}/tests/local-db.mjs`).then((m) => m.localDb())
  : Promise.resolve(supabaseDb(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!)));
