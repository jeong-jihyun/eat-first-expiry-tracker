import { ART } from "@/lib/food-art";
import { withWeekday, dueLabel, monthDay } from "@/lib/dates";
import { kindOf } from "@/lib/foods";
import { dueDate, left, type Food } from "@/lib/store";

export const Pic = ({ name }: { name: string }) => <svg className="pic" viewBox="0 0 80 80" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[kindOf(name)] }} />;

/** 앱의 얼굴인 냉장고. 처음 화면, 초대 화면, 앱 아이콘이 같은 그림을 쓴다 */
export const Fridge = ({ plus = false }: { plus?: boolean }) => (
  <svg className="fridge" viewBox="0 0 200 200" aria-hidden="true">
    <ellipse cx="96" cy="187" rx="66" ry="7" fill="#4d4370" opacity=".12" />
    <path d="M50 178h12v8H50zM130 178h12v8h-12z" fill="#a9a2bd" />
    <rect x="36" y="16" width="120" height="166" rx="20" fill="#d9d4e6" />
    <rect x="36" y="16" width="110" height="166" rx="20" fill="#f7f5fb" stroke="#c9c3da" strokeWidth="3" />
    <path d="M37 76h108" stroke="#c9c3da" strokeWidth="4" />
    <path d="M52 40v20M52 92v34" stroke="#aaa3bf" strokeWidth="7" strokeLinecap="round" />
    <path d="M70 30h54" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    {plus ? <><circle cx="150" cy="150" r="27" fill="#f28b75" /><path d="M150 138v24M138 150h24" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></>
      : <path d="M166 40l6-16M174 52l16-8M174 66l14 3" stroke="#f28b75" strokeWidth="6" strokeLinecap="round" />}
  </svg>
);

const PATHS = {
  torch: "M8 3h8v4l-2 4v10h-4V11L8 7zM8 7h8M12 14v2",
  home: "M4 11.500 12 4.500l8 7V20H4zM10 20v-5.500h4V20", fridge: "M6 3h12v18H6zM6 10h12M9 6v1.500M9 13v3", log: "M5 3h14v18H5zM9 8h6M9 12h6M9 16h3",
  set: "M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0", find: "M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0M15.500 15.500 21 21",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4M12 3v2",
  code: "M4 6v12M7.500 6v12M11 6v12M13.500 6v12M17 6v12M20 6v12",
  plus: "M12 5v14M5 12h14", close: "M5 5l14 14M19 5 5 19", next: "M9 5l7 7-7 7", cal: "M4 6h16v15H4zM4 10.500h16M8 3v5M16 3v5", check: "M6 12.500l4 4L18 8", bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
};
export const Ic = ({ n, className = "" }: { n: keyof typeof PATHS; className?: string }) => <svg className={`ic ${className}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;
export const Ok = () => <svg className="ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--dg)" /><path d="M7 12.500l3.500 3.500L17 9" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Card({ f, onOpen }: { f: Food; onOpen: (id: number) => void }) {
  const n = left(f);
  const note = n < 0 ? dueLabel(n) : f.opened ? `${monthDay(f.opened)} 개봉` : f.memo;
  return (
    <button className="card" onClick={() => onOpen(f.id)}>
      <Pic name={f.name} />
      <span><b>{f.name}</b><span className="sub">{withWeekday(dueDate(f))}</span>{note && <span className={`sub ${n < 0 ? "late" : ""}`}>{note}</span>}</span>
      <span className="tag">{f.place}</span><Ic n="next" className="ch" />
    </button>
  );
}
