"use client";
import { useEffect, useRef, useState } from "react";
import { daysLeft, dueLabel, inDays, monthDay, parseTyped } from "@/lib/dates";
import { COMMON, PLACES, usualPlace } from "@/lib/foods";
import { getPhoto } from "@/lib/photos";
import type { Info } from "@/lib/product";
import type { Food } from "@/lib/store";
import { PhotoField } from "./Photo";
import Scan from "./Scan";
import { Ic, Pic } from "./ui";

export type Input = Pick<Food, "name" | "date" | "place" | "memo"> & { code?: string; /** 없으면 그대로 두고, null 이면 지운다 */ photo?: Blob | null };
const OTHER = "다른 자리";
type Goods = Info & { code: string; name: string };
/** 바코드로 찾은 제품 정보 */
function About({ x, name }: { x: Goods; name: string }) {
  const [all, setAll] = useState(false), parts = x.parts.join(", "), long = parts.length > 70;
  const rows = [["제품 이름", x.name === name ? "" : x.name], ["만든 곳", x.maker], ["종류", x.kind], ["보관 기간", x.keep], ["원재료", parts]].filter(([, v]) => v);
  if (!rows.length) return null;
  return (<div className="goods"><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={k === "원재료" && long && !all ? "cut" : ""}>{v}</dd></div>)}</dl>
    {long && <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "원재료 접기" : "원재료 모두 보기"}</button>}
    <p className="sub">식품안전나라의 예전 자료라 지금 포장과 다를 수 있어요. 알레르기와 소비기한은 꼭 포장에서 확인하세요.</p></div>);
}

export default function Form({ old, codes, scan, onScan, onSave, onClose }: { old?: Food; codes: Record<string, string>; scan: boolean; onScan: () => void; onSave: (x: Input) => void; onClose: () => void }) {
  const [name, setName] = useState(old?.name ?? ""), [num, setNum] = useState(old?.date.replaceAll("-", "") ?? ""), [memo, setMemo] = useState(old?.memo ?? "");
  // 직접 고르기 전까지는 이름에 맞는 자리를 미리 골라 둔다
  const [picked, setPicked] = useState<string | null>(old ? (PLACES.includes(old.place) ? old.place : OTHER) : null), [custom, setCustom] = useState(old && !PLACES.includes(old.place) ? old.place : "");
  const [code, setCode] = useState(""), [tip, setTip] = useState(""), [msg, setMsg] = useState(""), nameRef = useRef<HTMLInputElement>(null), numRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null), newPhoto = useRef(false), [none, setNone] = useState("");
  useEffect(() => { if (old) getPhoto(old.id).then((b) => { if (b && !newPhoto.current) setPhoto(b); }).catch(() => {}); }, [old?.id]);
  const usual = usualPlace(name.trim()), place = picked ?? usual ?? "냉장";
  const digits = num.replace(/\D/g, ""), date = parseTyped(num), wrong = !date && [4, 6, 8].includes(digits.length);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setMsg("이름을 적거나 골라 주세요."); return nameRef.current?.focus(); }
    if (!date) { setMsg(wrong ? "없는 날짜예요. 다시 확인해 주세요." : "날짜를 적어 주세요. 예: 1228"); return numRef.current?.focus(); }
    onSave({ name: name.trim(), date, place: place === OTHER ? custom.trim() || OTHER : place, memo: memo.trim(), ...(code ? { code } : {}), ...(newPhoto.current ? { photo } : {}) });
  };
  // 이름을 바꾸거나 다시 찍을 때마다 번호가 오른다. 찾는 동안 번호가 바뀌었으면 늦게 온 이름은 버린다
  const turn = useRef(0), fromCode = useRef(false), last = useRef(""), [goods, setGoods] = useState<Goods | null>(null);
  const write = (n: string, byCode = false) => { turn.current++; fromCode.current = byCode; setName(n); setMsg(""); };
  const found = async (c: string) => {
    onClose(); setCode(c); setMsg(""); setGoods(null); setNone(""); last.current = c;
    const known = codes[c], ask = fetch(`/api/barcode?code=${c}`).then((r) => r.json()).then((x: { name: string | null; info?: Info }) => { if (last.current === c && x.name && x.info) setGoods({ ...x.info, code: c, name: x.name }); return x.name; }).catch(() => null);
    if (known) { write(known, true); setTip(`바코드 ${c}를 읽어 전에 적은 이름을 넣었어요.`); return; }
    if (fromCode.current) write(""); // 앞에 찍은 다른 제품의 이름이 남지 않게 한다
    const mine = ++turn.current; setTip(`바코드 ${c}를 읽었어요. 이름을 찾는 중`); const n = await ask;
    if (mine !== turn.current) { if (last.current === c) setTip(`바코드 ${c}를 읽었어요. 적은 이름을 기억해 둘게요.`); return; }
    if (n) { write(n, true); setTip(`바코드 ${c}에서 찾은 이름이에요. 알아보기 쉽게 고쳐도 됩니다.`); } else { setTip(`바코드 ${c}는 잘 읽었는데 자료에 이름이 없어요. 한 번 적어 두면 다음부터 저절로 채워요.`); setNone(c); }
  };
  return (<>
    <header><div className="nar bar"><h1>{old ? "고치기" : "음식 넣기"}</h1><button onClick={onClose} aria-label="닫기"><Ic n="close" /></button></div></header>
    <form className="nar" onSubmit={save}>
      <div className="sec"><div id="pv"><Pic name={name || "그밖"} /></div>
        {!old && <button type="button" className="soft bar1" onClick={onScan}><Ic n="code" />바코드로 이름 넣기</button>}
        <input ref={nameRef} className="fld" value={name} maxLength={40} onChange={(e) => write(e.target.value)} aria-label="이름" placeholder="이름 (예: 두부)" autoComplete="off" enterKeyHint="next" />
        {tip && <p className="sub" role="status">{tip}</p>}
        {none && <div className="goods"><p>코리안넷에는 있을 수 있어요. 열어서 이름을 보고, 돌아와 위 칸에 적어 주세요.</p><a className="soft" href={`https://gs1.koreannet.or.kr/pr/${none}`} target="_blank" rel="noreferrer">코리안넷에서 이름 보기</a></div>}
        {goods && <About key={goods.code} x={goods} name={name.trim()} />}
        {!old && <div className="chips">{COMMON.map((k) => <button type="button" key={k} aria-pressed={name === k} onClick={() => { write(k); numRef.current?.focus(); }}>{k}</button>)}</div>}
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
      <PhotoField photo={photo} onChange={(b) => { newPhoto.current = true; setPhoto(b); }} />
      <div className="sec"><h2><label htmlFor="memo">메모</label></h2><input className="fld" id="memo" value={memo} maxLength={80} onChange={(e) => setMemo(e.target.value)} placeholder="안 써도 됩니다" autoComplete="off" /></div>
      <div id="act"><p className="late" role="alert">{msg}</p><button className="go">{old ? "고친 대로 저장" : "넣기"}</button></div>
    </form>
    {scan && <Scan onCode={found} onClose={onClose} />}
  </>);
}
