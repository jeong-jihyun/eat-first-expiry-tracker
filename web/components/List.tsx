"use client";
import { useState } from "react";
import { byDue, left, type Box } from "@/lib/store";
import { dueLabel } from "@/lib/dates";
import { kindOf, PLACES } from "@/lib/foods";
import { Card, Ic, Pic } from "./ui";

export default function List({ box, tab, setTab, onOpen }: { box: Box; tab: string; setTab: (t: string) => void; onOpen: (id: number) => void }) {
  const [q, setQ] = useState<string | null>(null);
  const week = box.foods.filter((f) => left(f) <= 7).length, rank = (p: string) => (PLACES.indexOf(p) + 1 || 9);
  const places = [...new Set(box.foods.map((f) => f.place))].sort((a, b) => rank(a) - rank(b));
  const tabs: [string, number][] = [["전체", box.foods.length], ["7일 안", week], ...places.map((p): [string, number] => [p, box.foods.filter((f) => f.place === p).length])];
  const now = tabs.some(([t]) => t === tab) ? tab : "전체", word = q?.trim() ?? "";
  const shown = [...box.foods].sort(byDue).filter((f) => word ? (f.name + f.memo + kindOf(f.name)).includes(word) : now === "전체" || (now === "7일 안" ? left(f) <= 7 : f.place === now));
  const groups: { title: string; n: number; foods: typeof shown }[] = [];
  for (const f of shown) {
    const n = left(f), title = n < 0 ? "날짜가 지났어요" : n > 30 ? "한 달 넘게 남음" : dueLabel(n);
    const g = groups.find((x) => x.title === title); g ? g.foods.push(f) : groups.push({ title, n, foods: [f] });
  }
  return (<>
    <header><div className="pg">
      <div className="bar"><h1>냉장고</h1><button aria-expanded={q !== null} aria-label="찾기" onClick={() => setQ(q === null ? "" : null)}><Ic n="find" /></button></div>
      {q !== null && <div id="find"><input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="이름으로 찾기" placeholder="이름으로 찾기 (예: 두부)" autoComplete="off" /><button onClick={() => setQ(null)}>닫기</button></div>}
      {box.foods.length > 0 && <div className="chips" id="tabs">{tabs.map(([t, n]) => <button key={t} aria-pressed={!word && now === t} onClick={() => { setTab(t); setQ(null); scrollTo(0, 0); }}>{t} {n}</button>)}</div>}
    </div></header>
    <div id="list" className={`pg ${groups.length < 2 ? "one" : ""}`}>
      {groups.map((g) => <section key={g.title}><h2 className="gh" style={{ "--c": `var(--${g.n < 0 ? "dr" : g.n <= 3 ? "do" : "dg"})` } as React.CSSProperties}><i>{g.n < 0 ? "!" : ""}</i>{g.title}<span>{g.foods.length}개</span></h2>{g.foods.map((f) => <Card key={f.id} f={f} onOpen={onOpen} />)}</section>)}
      {!groups.length && <div className="none">{!word && <Pic name="우유" />}<h2>{word ? `'${word}' 없어요` : "아직 넣은 음식이 없어요"}</h2><p className="sub">{word ? "다른 이름으로 찾아 보세요." : "아래 넣기를 눌러 첫 음식을 적어 보세요."}</p></div>}
    </div>
  </>);
}
