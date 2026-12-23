"use client";
import { useEffect, useState } from "react";
import { byDue, left, type Box } from "@/lib/store";
import { dueLabel } from "@/lib/dates";
import type { News } from "@/lib/news";
import { state } from "@/lib/push-client";
import { Ic, Pic } from "./ui";

const day = (s: string) => { const [, m, d] = s.split("-").map(Number); return `${m}월 ${d}일`; };

export default function Home({ box, shared, onOpen, onList, onAdd, onAlarm, onSample }: { box: Box; shared: boolean; onOpen: (id: number) => void; onList: (tab?: string) => void; onAdd: () => void; onAlarm: () => void; onSample: () => void }) {
  const [news, setNews] = useState<News[] | null>(null), [quiet, setQuiet] = useState(false);
  useEffect(() => { state().then((s) => setQuiet(s === "off" || s === "ios")).catch(() => {}); }, []);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/news", { signal: c.signal }).then((r) => r.json()).then((x) => setNews(Array.isArray(x.items) ? x.items : [])).catch(() => { if (!c.signal.aborted) setNews([]); });
    return () => c.abort();
  }, []);
  const sorted = [...box.foods].sort(byDue), line = sorted.filter((f) => left(f) >= 0).slice(0, 3), past = sorted.filter((f) => left(f) < 0).length;
  return (
    <div className="pg home">
      <section className="hero">
        <h1>먼저 먹자</h1>
        <p>{line.length ? "냉장고 속 음식이 순서대로 줄을 섰어요" : "잊고 버리는 음식이 없도록"}</p>
        <div className={`queue ${line.length ? "" : "still"}`}>
          {line.length
            ? line.map((f) => <button key={f.id} onClick={() => onOpen(f.id)}><Pic name={f.name} /><span className="plate"><b>{f.name}</b><span className={left(f) <= 3 ? "hot" : ""}>{dueLabel(left(f))}</span></span></button>)
            : ["우유", "두부", "채소"].map((n) => <div key={n}><Pic name={n} /><span className="plate" /></div>)}
        </div>
        {box.foods.length
          ? <div className="hgos"><button className="hgo" onClick={() => onList()}>냉장고 <span>{box.foods.length}개</span></button><button className="hgo line" onClick={onAdd}>넣기</button></div>
          : <div className={shared ? "" : "hgos"}><button className="hgo" onClick={onAdd}>첫 음식 넣기</button>{!shared && <button className="hgo line" onClick={onSample}>예시로 보기</button>}</div>}
      </section>
      <div className="below">
        {past > 0 && <button className="warn" onClick={() => onList()}><i>!</i><span>날짜가 지난 음식이 {past}개 있어요</span><Ic n="next" className="ch" /></button>}
        {quiet && box.foods.length > 0 && <button className="warn" onClick={onAlarm}><Ic n="bell" /><span>먹을 날이 다가오면 알려 드릴까요?</span><Ic n="next" className="ch" /></button>}
        <section className="news" aria-busy={!news}>
          <h2>건강 뉴스</h2>
          {!news && [1, 2, 3].map((i) => <div key={i} className="nrow wait"><span /><span /></div>)}
          {news?.map((x) => <a key={x.url} className="nrow" href={x.url} target="_blank" rel="noopener noreferrer"><b>{x.title}</b><span className="sub">{x.source}, {day(x.date)}</span></a>)}
          {news && (news.length
            ? <p className="sub foot">식품의약품안전처와 보건복지부가 직접 올린 소식입니다. 누르면 원문이 열립니다.</p>
            : <p className="sub foot">지금은 소식을 불러오지 못했어요. <a href="https://www.foodsafetykorea.go.kr" target="_blank" rel="noopener noreferrer">식품안전나라</a>에서 볼 수 있습니다.</p>)}
        </section>
      </div>
    </div>
  );
}
