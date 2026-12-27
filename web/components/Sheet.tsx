"use client";
import { useEffect, useRef, useState } from "react";
import { dueLabel, iso, monthDay, today, withWeekday } from "@/lib/dates";
import { getPhoto } from "@/lib/photos";
import { dueDate, left, type Food } from "@/lib/store";
import { useUrl, Viewer } from "./Photo";
import { Ic, Ok, Pic } from "./ui";

export default function Sheet({ f, onClose, onChange, onDone, onEdit }: { f: Food; onClose: () => void; onChange: (f: Food) => void; onDone: (r: "eat" | "toss") => void; onEdit: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), n = left(f), past = n < 0, [photo, setPhoto] = useState<Blob>(), [see, setSee] = useState(false), url = useUrl(photo);
  useEffect(() => { getPhoto(f.id).then(setPhoto).catch(() => {}); }, [f.id]);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const within = (k: number | null) => onChange({ ...f, opened: k ? f.opened ?? iso(today()) : null, within: k });
  return (
    <dialog ref={ref} aria-labelledby="dn" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}><div id="dbox">
      <i className="grip" />
      <div className="top"><Pic name={f.name} /><div><h2 id="dn" style={{ fontSize: 22 }}>{f.name}</h2><p className="sub">{f.place}, 포장 날짜 {monthDay(f.date)}</p>{f.memo && <p className="sub">{f.memo}</p>}</div></div>
      <p className={`due ${past ? "late" : n <= 3 ? "soon" : ""}`}><b>{dueLabel(n)}</b><span>{withWeekday(dueDate(f))}</span></p>
      {past ? <p>지난 음식은 먹지 않는 것이 원칙이에요.</p> : <div><h2>{f.opened ? "개봉했어요" : "개봉했나요?"}</h2>
        <p className="sub" style={{ margin: "3px 0 11px" }}>{f.opened ? `${monthDay(dueDate(f))}까지 먹기로 했어요.` : "뜯으면 포장 날짜보다 빨리 먹어야 해요. 며칠 안에 먹을지 고르세요."}</p>
        <div className="chips">{[1, 2, 3, 5].map((k) => <button key={k} aria-pressed={f.within === k} onClick={() => within(k)}>{k}일</button>)}{f.opened && <button onClick={() => within(null)}>취소</button>}</div></div>}
      {url && <button className="soft shotopen" onClick={() => setSee(true)}><img src={url} alt="" />포장 사진 보기</button>}
      <div style={{ display: "grid", gap: 10 }}>
        <div className="two"><button className="act" onClick={() => onDone("eat")}><Ok />{past ? "이미 먹었어요" : "다 먹었어요"}</button><button className="act" onClick={() => onDone("toss")}><Ic n="bin" className="late" />버렸어요</button></div>
        <div className="two"><button className="soft" onClick={onEdit}>고치기</button><button className="soft" onClick={onClose}>닫기</button></div>
      </div>
    </div>{see && url && <Viewer url={url} onClose={() => setSee(false)} />}</dialog>
  );
}
