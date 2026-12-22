"use client";
import { useState } from "react";
import { withWeekday } from "@/lib/dates";
import type { Box } from "@/lib/store";
import { Ok, Pic } from "./ui";

export default function Log({ box, onUndo }: { box: Box; onUndo: (id: number) => void }) {
  const [seg, setSeg] = useState<"eat" | "toss">("eat"), list = box.done.filter((d) => d.result === seg).reverse(), count = (r: string) => box.done.filter((d) => d.result === r).length;
  return (<>
    <header><div className="nar bar"><h1>기록</h1></div></header>
    <div className="nar pad">
      <div className="sec" style={{ paddingBottom: 6 }}><div id="seg"><button aria-pressed={seg === "eat"} onClick={() => setSeg("eat")}>먹은 것 {count("eat")}</button><button aria-pressed={seg === "toss"} onClick={() => setSeg("toss")}>버린 것 {count("toss")}</button></div></div>
      {list.map((d) => <div className="lrow" key={d.id}><span className="lp"><Pic name={d.name} />{d.result === "eat" && <Ok />}</span><span><b>{d.name}</b><span className="sub">{withWeekday(d.on)}</span></span><button className="soft" onClick={() => onUndo(d.id)} aria-label={`${d.name} 되돌리기`}>되돌리기</button></div>)}
      {!list.length && <div className="none"><p className="sub">{seg === "eat" ? "아직 먹은 것이 없어요." : "버린 것이 없어요."}</p></div>}
    </div>
  </>);
}
