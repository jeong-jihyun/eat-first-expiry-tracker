import { daysLeft, inDays, shift } from "./dates.ts";

export type Food = { id: number; name: string; date: string; place: string; memo: string; opened: string | null; within: number | null };
export type Done = Food & { result: "eat" | "toss"; on: string };
/** codes: 한 번 이름을 적어 둔 바코드(13자리)와 그 이름 */
export type Box = { v: 1; foods: Food[]; done: Done[]; remind: number[]; codes: Record<string, string> };

export const KEY = "eat-first:v1";
export const empty = (): Box => ({ v: 1, foods: [], done: [], remind: [1, 3], codes: {} });

/** 먹을 날: 포장 날짜와 '개봉한 날 + 고른 날수' 중 빠른 날 */
export function dueDate(f: Food): string {
  if (!f.opened || !f.within) return f.date;
  const s = shift(f.opened, f.within);
  return s < f.date ? s : f.date;
}
export const left = (f: Food) => daysLeft(dueDate(f));
export const byDue = (a: Food, b: Food) => left(a) - left(b) || a.id - b.id;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
function food(x: any): Food | null {
  if (!x || !Number.isInteger(x.id) || !str(x.name, 40) || !DATE.test(x.date)) return null;
  const opened = DATE.test(x.opened) ? x.opened : null;
  return { id: x.id, name: str(x.name, 40), date: x.date, place: str(x.place, 20) || "냉장", memo: str(x.memo, 80), opened, within: opened && Number.isInteger(x.within) ? x.within : null };
}
/** 저장된 글을 읽는다. 읽을 수 없으면 null (원래 글을 지우지 않도록 부르는 쪽이 따로 둔다) */
export function read(text: string): Box | null {
  try {
    const x = JSON.parse(text);
    if (x?.v !== 1 || !Array.isArray(x.foods)) return null;
    const foods = x.foods.map(food).filter(Boolean) as Food[];
    const done = (Array.isArray(x.done) ? x.done : []).flatMap((d: any) => {
      const f = food(d); return f && (d.result === "eat" || d.result === "toss") && DATE.test(d.on) ? [{ ...f, result: d.result, on: d.on }] : [];
    }) as Done[];
    const codes = Object.fromEntries(Object.entries(x.codes ?? {}).filter(([k, n]) => /^\d{13}$/.test(k) && typeof n === "string" && n).slice(-500).map(([k, n]) => [k, str(n, 40)]));
    return { v: 1, codes, foods, done, remind: Array.isArray(x.remind) ? x.remind.filter((n: unknown) => Number.isInteger(n)) : [1, 3] };
  } catch { return null; }
}

export function sample(): Box {
  const rows: [string, number, string][] = [["삼겹살", -1, "냉장"], ["두부", 0, "냉장"], ["우유", 1, "냉장"], ["식빵", 2, "실온"], ["달걀", 2, "냉장"], ["딸기 요거트", 5, "냉장"], ["오렌지 주스", 12, "냉장"], ["고기만두", 64, "냉동"], ["선크림", 150, "화장대"]];
  const mk = (id: number, name: string, n: number, place: string): Food => ({ id, name, date: inDays(n), place, memo: "", opened: null, within: null });
  return { v: 1, codes: {}, foods: rows.map((r, i) => mk(i + 1, ...r)), done: [{ ...mk(10, "시금치", 1, "냉장"), result: "eat", on: inDays(-1) }, { ...mk(11, "어묵", -3, "냉장"), result: "toss", on: inDays(-3) }], remind: [1, 3] };
}
