const DAY = 864e5;
export const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const toDate = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const shift = (s: string, n: number) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const inDays = (n: number) => shift(iso(today()), n);
/** 오늘부터 남은 날. 지났으면 음수 */
export const daysLeft = (s: string) => Math.round((toDate(s).getTime() - today().getTime()) / DAY);
export const monthDay = (s: string) => { const d = toDate(s); return `${d.getFullYear() !== today().getFullYear() ? `${d.getFullYear()}년 ` : ""}${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const withWeekday = (s: string) => `${monthDay(s)} (${"일월화수목금토"[toDate(s).getDay()]})`;
export const dueLabel = (n: number) => n < 0 ? `${-n}일 지남` : n === 0 ? "오늘까지" : n === 1 ? "내일까지" : `${n}일 남음`;

/** 포장에 찍힌 숫자를 날짜로. 1228, 261228, 20261228 을 받는다. 없는 날짜면 null */
export function parseTyped(v: string): string | null {
  const s = v.replace(/\D/g, "");
  let y: number, m: number, d: number;
  if (s.length === 4) {
    m = +s.slice(0, 2); d = +s.slice(2); y = today().getFullYear();
    // 반년보다 더 지난 날짜면 내년 것으로 본다 (12월에 0105 를 적는 경우)
    if ((today().getTime() - new Date(y, m - 1, d).getTime()) / DAY > 180) y++;
  } else if (s.length === 6) { y = 2000 + +s.slice(0, 2); m = +s.slice(2, 4); d = +s.slice(4); }
  else if (s.length === 8) { y = +s.slice(0, 4); m = +s.slice(4, 6); d = +s.slice(6); }
  else return null;
  const x = new Date(y, m - 1, d);
  return x.getMonth() === m - 1 && x.getDate() === d && y > 2020 && y < 2060 ? iso(x) : null;
}
