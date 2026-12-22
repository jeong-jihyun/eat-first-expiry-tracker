"use client";
import { useMemo, useState } from "react";
import { FEATURES, GROUPS, type FeatureGroup } from "@/lib/kit";
import { Icon } from "./icons";

export function FeatureList() {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<FeatureGroup | "전체">("전체");
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return FEATURES.filter((f) => (group === "전체" || f.group === group) &&
      words.every((w) => `${f.group} ${f.name} ${f.summary} ${f.detail} ${f.file}`.toLowerCase().includes(w)));
  }, [q, group]);

  return (
    <div>
      <div className="finder">
        <label className="search"><Icon name="search" size={20} /><span className="sr">기능 검색</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="기능 검색 (예: 환불)" /></label>
        <div className="chips" role="group" aria-label="기능 종류">
          {(["전체", ...GROUPS] as const).map((g) => <button key={g} type="button" className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>{g}</button>)}
        </div>
      </div>
      <p className="count" role="status">{list.length}개 기능</p>
      {list.length === 0 ? (
        <div className="empty"><p><b>찾는 기능이 없습니다.</b></p><p>다른 말로 검색하거나 전체 목록을 보세요.</p>
          <button type="button" className="btn ghost" onClick={() => { setQ(""); setGroup("전체"); }}>전체 보기</button></div>
      ) : (
        <ul className="features">
          {list.map((f) => (
            <li key={f.id}><details>
              <summary><span className="f-group">{f.group}</span><span className="f-name"><b>{f.name}</b><span>{f.summary}</span></span><Icon name="down" size={20} /></summary>
              <div className="f-body"><p>{f.detail}</p><p><code>{f.file}</code></p></div>
            </details></li>
          ))}
        </ul>
      )}
    </div>
  );
}
