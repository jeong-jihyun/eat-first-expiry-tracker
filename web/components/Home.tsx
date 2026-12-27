"use client";
import { useEffect, useState } from "react";
import { byDue, left, type Box } from "@/lib/store";
import { dueLabel } from "@/lib/dates";
import { state } from "@/lib/push-client";
import { Ic, Pic } from "./ui";

const Logo = () => <img className="logo" src="/icon-192.png" width={64} height={64} alt="" />;
const Photo = () => <img className="photo" src="/fridge-2.webp" width={1200} height={900} alt="냉장고 안에서 본, 문을 열고 음식을 들여다보는 엄마와 아이" />;
/** 무슨 앱인지, 어떻게 쓰는지 */
const HOW = [["code", "바코드를 찍거나 이름을 적어요", "제품 이름은 앱이 찾아 채워요"], ["cal", "포장에 적힌 날짜를 넣어요", "먼저 먹을 것부터 줄을 세워요"], ["bell", "먹을 날이 다가오면 알려 드려요", "며칠 전에 받을지 고를 수 있어요"]] as const;

export default function Home({ box, shared, onOpen, onList, onAdd, onAlarm, onSample }: { box: Box; shared: boolean; onOpen: (id: number) => void; onList: (tab?: string) => void; onAdd: () => void; onAlarm: () => void; onSample: () => void }) {
  const [quiet, setQuiet] = useState(false);
  useEffect(() => { state().then((s) => setQuiet(s === "off" || s === "ios")).catch(() => {}); }, []);
  const sorted = [...box.foods].sort(byDue), line = sorted.filter((f) => left(f) >= 0).slice(0, 3), past = sorted.filter((f) => left(f) < 0).length;
  return (
    <div className="pg home">
      {box.foods.length
        ? <section className="hero">
          <Photo />
          <div className="brand"><Logo /><div><h1>먼저 먹자</h1><p>소비기한을 챙겨 주는 우리 집 냉장고 앱</p></div></div>
          {line.length > 0 && <h2 className="qh">이 음식부터 드세요</h2>}
          {line.length > 0 && <div className="queue">{line.map((f) => <button key={f.id} onClick={() => onOpen(f.id)}><Pic name={f.name} /><b>{f.name}</b><span className={left(f) <= 3 ? "hot" : ""}>{dueLabel(left(f))}</span></button>)}</div>}
          <div className="hgos" style={line.length ? undefined : { marginTop: 18 }}><button className="pill" onClick={() => onList()}>냉장고 열기 <span>{box.foods.length}개</span></button><button className="pill hi" onClick={onAdd}><Ic n="plus" />넣기</button></div>
        </section>
        : <section className="hero hello">
          <Photo />
          <div className="brand"><Logo /><div><h1>먼저 먹자</h1><p>소비기한을 챙겨 주는 우리 집 냉장고 앱</p></div></div>
          <button className="pill hi" onClick={onAdd}>첫 음식 넣기</button>
          {!shared && <button className="pill" onClick={onSample}>예시로 보기</button>}
        </section>}
      <div className="below">
        {past > 0 && <button className="warn" onClick={() => onList()}><i>!</i><span>날짜가 지난 음식이 {past}개 있어요</span><Ic n="next" className="ch" /></button>}
        {quiet && box.foods.length > 0 && <button className="warn" onClick={onAlarm}><Ic n="bell" /><span>먹을 날이 다가오면 알려 드릴까요?</span><Ic n="next" className="ch" /></button>}
        <section className="guide"><h2>이렇게 써요</h2><ul>{HOW.map(([icon, t, d]) => <li key={t}><Ic n={icon} /><div><b>{t}</b><span className="sub">{d}</span></div></li>)}</ul></section>
      </div>
    </div>
  );
}
