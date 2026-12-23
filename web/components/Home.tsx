"use client";
import { useEffect, useState } from "react";
import { byDue, left, type Box } from "@/lib/store";
import { dueLabel } from "@/lib/dates";
import type { News } from "@/lib/news";
import { state } from "@/lib/push-client";
import { Fridge, Ic, Pic } from "./ui";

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
      {box.foods.length
        ? <section className="hero">
          <h1>먼저 먹자</h1>
          <p>{line.length ? "이 음식부터 드세요" : "잊고 버리는 음식이 없도록"}</p>
          {line.length > 0 && <div className="queue">{line.map((f) => <button key={f.id} onClick={() => onOpen(f.id)}><Pic name={f.name} /><b>{f.name}</b><span className={left(f) <= 3 ? "hot" : ""}>{dueLabel(left(f))}</span></button>)}</div>}
          <div className="hgos" style={line.length ? undefined : { marginTop: 18 }}><button className="pill" onClick={() => onList()}>냉장고 열기 <span>{box.foods.length}개</span></button><button className="pill hi" onClick={onAdd}><Ic n="plus" />넣기</button></div>
        </section>
        : <section className="hero hello">
          <Fridge />
          <h1>먼저 먹자</h1>
          <p>먼저 먹을 것부터 알려 드려요</p>
          <button className="pill hi" onClick={onAdd}>첫 음식 넣기</button>
          {!shared && <button className="pill" onClick={onSample}>예시로 보기</button>}
        </section>}
      <div className="below">
        {past > 0 && <button className="warn" onClick={() => onList()}><i>!</i><span>날짜가 지난 음식이 {past}개 있어요</span><Ic n="next" className="ch" /></button>}
        {quiet && box.foods.length > 0 && <button className="warn" onClick={onAlarm}><Ic n="bell" /><span>먹을 날이 다가오면 알려 드릴까요?</span><Ic n="next" className="ch" /></button>}
        <section className="news" aria-busy={!news}>
          <h2>건강 뉴스</h2>
          {!news && [1, 2, 3].map((i) => <div key={i} className="nrow wait"><span /><span /></div>)}
          {news?.map((x) => <a key={x.url} className="nrow" href={x.url} target="_blank" rel="noopener noreferrer"><b>{x.title}</b><span className="sub">{x.source}, {day(x.date)}</span></a>)}
          {news && (news.length
            ? <p className="sub foot">식품의약품안전처와 보건복지부가 직접 올린 소식입니다. 누르면 원문이 열립니다.</p>
            : <p className="sub foot">{navigator.onLine ? "지금은 소식을 불러오지 못했어요. " : "인터넷이 연결되면 소식을 보여 드려요. 음식은 그대로 볼 수 있어요. "}<a href="https://www.foodsafetykorea.go.kr" target="_blank" rel="noopener noreferrer">식품안전나라</a>에서 볼 수 있습니다.</p>)}
        </section>
      </div>
    </div>
  );
}
