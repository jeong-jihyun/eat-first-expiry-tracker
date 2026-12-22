"use client";
import { useRef, useState } from "react";
import { daysLeft, dueLabel, inDays, monthDay, parseTyped } from "@/lib/dates";
import { COMMON, PLACES, usualPlace } from "@/lib/foods";
import type { Food } from "@/lib/store";
import { Ic, Pic } from "./ui";

export type Input = Pick<Food, "name" | "date" | "place" | "memo">;
const OTHER = "다른 자리";

export default function Form({ old, onSave, onClose }: { old?: Food; onSave: (x: Input) => void; onClose: () => void }) {
  const [name, setName] = useState(old?.name ?? ""), [num, setNum] = useState(old?.date.replaceAll("-", "") ?? ""), [memo, setMemo] = useState(old?.memo ?? "");
  // 직접 고르기 전까지는 이름에 맞는 자리를 미리 골라 둔다
  const [picked, setPicked] = useState<string | null>(old ? (PLACES.includes(old.place) ? old.place : OTHER) : null), [custom, setCustom] = useState(old && !PLACES.includes(old.place) ? old.place : "");
  const [msg, setMsg] = useState(""), nameRef = useRef<HTMLInputElement>(null), numRef = useRef<HTMLInputElement>(null);
  const usual = usualPlace(name.trim()), place = picked ?? usual ?? "냉장";
  const digits = num.replace(/\D/g, ""), date = parseTyped(num), wrong = !date && [4, 6, 8].includes(digits.length);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setMsg("이름을 적거나 골라 주세요."); return nameRef.current?.focus(); }
    if (!date) { setMsg(wrong ? "없는 날짜예요. 다시 확인해 주세요." : "날짜를 적어 주세요. 예: 1228"); return numRef.current?.focus(); }
    onSave({ name: name.trim(), date, place: place === OTHER ? custom.trim() || OTHER : place, memo: memo.trim() });
  };
  return (<>
    <header><div className="nar bar"><h1>{old ? "고치기" : "음식 넣기"}</h1><button onClick={onClose} aria-label="닫기"><Ic n="close" /></button></div></header>
    <form className="nar" onSubmit={save}>
      <div className="sec"><div id="pv"><Pic name={name || "그밖"} /></div>
        <input ref={nameRef} className="fld" value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setMsg(""); }} aria-label="이름" placeholder="이름 (예: 두부)" autoComplete="off" enterKeyHint="next" />
        {!old && <div className="chips">{COMMON.map((k) => <button type="button" key={k} aria-pressed={name === k} onClick={() => { setName(k); setMsg(""); numRef.current?.focus(); }}>{k}</button>)}</div>}
      </div>
      <div className="sec"><h2><label htmlFor="num">포장 날짜</label></h2>
        <div className="nw"><input ref={numRef} className="fld" id="num" inputMode="numeric" value={num} maxLength={12} onChange={(e) => { setNum(e.target.value); setMsg(""); }} placeholder="숫자만 (예: 1228)" autoComplete="off" aria-describedby="read" /><Ic n="cal" /></div>
        <p id="read" className={wrong ? "late" : ""} aria-live="polite">{date ? `${monthDay(date)}, ${dueLabel(daysLeft(date))}` : wrong ? "없는 날짜예요. 다시 확인해 주세요." : digits ? "월과 일을 숫자로 이어서 적어 주세요." : ""}</p>
        <div className="chips" id="quick">{([[3, "3일 뒤"], [7, "1주 뒤"], [14, "2주 뒤"], [30, "30일 뒤"]] as const).map(([n, t]) => <button type="button" key={n} onClick={() => { setNum(inDays(n).replaceAll("-", "")); setMsg(""); }}>{t}</button>)}</div>
      </div>
      <div className="sec"><h2>자리</h2><p className="sub" id="pn">{!picked && usual ? `${usual}으로 골라 두었어요. 다르면 바꾸세요.` : "어디에 두었나요?"}</p>
        <div className="chips">{[...PLACES, OTHER].map((p) => <button type="button" key={p} aria-pressed={place === p} onClick={() => setPicked(p)}>{p}</button>)}</div>
        {place === OTHER && <input className="fld" autoFocus={!old} value={custom} maxLength={20} onChange={(e) => setCustom(e.target.value)} aria-label="다른 자리" placeholder="예: 거실 서랍" autoComplete="off" />}
      </div>
      <div className="sec"><h2><label htmlFor="memo">메모</label></h2><input className="fld" id="memo" value={memo} maxLength={80} onChange={(e) => setMemo(e.target.value)} placeholder="안 써도 됩니다" autoComplete="off" /></div>
      <div id="act"><p className="late" role="alert">{msg}</p><button className="go">{old ? "고친 대로 저장" : "넣기"}</button></div>
    </form>
  </>);
}
