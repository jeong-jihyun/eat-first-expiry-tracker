import type { Box, Food } from "./store.ts";
/**
 * 가족 냉장고에서 주고받는 한 줄. 음식마다 마지막으로 바뀐 때(at)를 달아 두고, 두 폰이 다르면 나중 것을 따른다.
 * gone: 지운 음식, code: 바코드와 이름
 */
export type Rec = { id: number; at: number; s: "in" | "eat" | "toss" | "gone" | "code"; name?: string; date?: string; place?: string; memo?: string; opened?: string | null; within?: number | null; on?: string };
export type Recs = Record<string, Rec>;
const DAY = 864e5, KEEP_DONE = 300, KEEP_GONE = 120 * DAY;

/** 두 폰에서 만든 번호가 겹치지 않게 시각과 난수로 만든다 */
export const newId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
export const uniqueIds = (b: Box): Box => { let n = newId(); const f = <T extends Food>(x: T): T => (x.id < 1e14 ? { ...x, id: n++ } : x); return { ...b, foods: b.foods.map(f), done: b.done.map(f) }; };

const same = (a: Rec, b: Rec) => { const { at: _a, ...x } = a, { at: _b, ...y } = b; return canonOne(x as Rec) === canonOne(y as Rec); };
const canonOne = (r: Rec) => JSON.stringify([r.id, r.at, r.s, r.name, r.date, r.place, r.memo, r.opened ?? null, r.within ?? null, r.on]);
export const canon = (r: Recs) => Object.values(r).sort((a, b) => a.id - b.id).map(canonOne).join("\n");

/** 지금 냉장고를 줄로 바꾼다. 지난번(before)과 달라진 줄에만 지금 시각을 단다 */
export function stamp(b: Box, before: Recs, now = Date.now()): Recs {
  const out: Recs = {};
  const add = (r: Rec) => { const p = before[r.id]; out[r.id] = p && same(p, r) ? p : { ...r, at: Math.max(now, (p?.at ?? 0) + 1) }; };
  const body = (f: Food) => ({ id: f.id, at: 0, name: f.name, date: f.date, place: f.place, memo: f.memo, opened: f.opened, within: f.within });
  for (const f of b.foods) add({ ...body(f), s: "in" });
  for (const d of b.done) add({ ...body(d), s: d.result, on: d.on });
  for (const [c, name] of Object.entries(b.codes)) add({ id: +c, at: 0, s: "code", name });
  for (const p of Object.values(before)) if (!out[p.id]) out[p.id] = p.s === "gone" ? p : { id: p.id, s: "gone", at: Math.max(now, p.at + 1) };
  return out;
}
export function merge(a: Recs, b: Recs, now = Date.now()): Recs {
  const out: Recs = { ...a };
  for (const r of Object.values(b)) { const p = out[r.id]; if (!p || r.at > p.at || (r.at === p.at && canonOne(r) > canonOne(p))) out[r.id] = r; }
  const done = Object.values(out).filter((r) => r.s === "eat" || r.s === "toss").sort((x, y) => (y.on ?? "").localeCompare(x.on ?? "") || y.id - x.id);
  for (const r of done.slice(KEEP_DONE)) delete out[r.id];
  for (const r of Object.values(out)) if (r.s === "gone" && r.at < now - KEEP_GONE) delete out[r.id];
  return out;
}
export function toBox(r: Recs, remind: number[]): Box {
  const all = Object.values(r).sort((a, b) => a.id - b.id), food = (x: Rec): Food => ({ id: x.id, name: x.name!, date: x.date!, place: x.place!, memo: x.memo ?? "", opened: x.opened ?? null, within: x.within ?? null });
  return {
    v: 1, remind, foods: all.filter((x) => x.s === "in").map(food),
    done: all.filter((x) => x.s === "eat" || x.s === "toss").sort((a, b) => a.on!.localeCompare(b.on!) || a.at - b.at).map((x) => ({ ...food(x), result: x.s as "eat" | "toss", on: x.on! })),
    codes: Object.fromEntries(all.filter((x) => x.s === "code").map((x) => [String(x.id).padStart(13, "0"), x.name!])),
  };
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** 받은 내용에서 모양이 맞는 줄만 고른다 */
export function readRecs(x: unknown): Recs | null {
  if (!Array.isArray(x)) return null;
  const out: Recs = {}, t = (v: unknown, n: number) => typeof v === "string" && v.length <= n;
  for (const r of x as Rec[]) {
    if (!r || !Number.isSafeInteger(r.id) || !Number.isFinite(r.at)) continue;
    const food = t(r.name, 40) && r.name && DATE.test(r.date ?? "") && t(r.place, 20) && t(r.memo ?? "", 80) && (r.opened == null || DATE.test(r.opened)) && (r.within == null || Number.isInteger(r.within));
    if (r.s === "gone" || (r.s === "code" && t(r.name, 40) && r.name) || (r.s === "in" && food) || ((r.s === "eat" || r.s === "toss") && food && DATE.test(r.on ?? ""))) out[r.id] = r;
  }
  return out;
}

const TOKEN = /([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22})/;
export type Ticket = { room: string; key: string };
/** 링크나 붙여 넣은 글에서 초대장을 찾는다 */
export const readTicket = (s: string): Ticket | null => { const m = s.match(new RegExp("#join=" + TOKEN.source)); return m ? { room: m[1], key: m[2] } : null; };
export const okRoom = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{22}$/.test(x);
export const okData = (x: unknown): x is string => typeof x === "string" && x.length >= 20 && x.length <= 160000 && /^[A-Za-z0-9_-]+$/.test(x);
/** 바코드를 13자리로 맞춘다. 숫자가 아니거나 길이가 다르면 null */
export const readCode = (s: string): string | null => (/^(\d{8}|\d{12,13})$/.test(s) ? s.padStart(13, "0") : null);
