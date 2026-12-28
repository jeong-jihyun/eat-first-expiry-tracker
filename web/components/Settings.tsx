"use client";
import { useState } from "react";
import { empty, read, type Box } from "@/lib/store";
import { clearPhotos } from "@/lib/photos";
import type { Share } from "@/lib/share-client";
import type { Ticket } from "@/lib/share-rules";
import Alarm from "./Alarm";
import Family from "./Family";

const WHEN: [number, string][] = [[0, "당일"], [1, "하루 전"], [3, "3일 전"], [7, "1주 전"], [30, "한 달 전"], [90, "석 달 전"], [180, "반년 전"]];
export default function Settings({ box, setBox, say, share, shareState, setShare, onTicket }: { box: Box; setBox: (b: Box) => void; say: (t: string) => void; share: Share | null; shareState: string; setShare: (s: Share | null, b?: Box) => void; onTicket: (t: Ticket) => void }) {
  const [paste, setPaste] = useState<string | null>(null), [wipe, setWipe] = useState(false), [err, setErr] = useState("");
  const got = paste ? read(paste.trim()) : null;
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify(box)); say("복사했어요. 메모장에 붙여 넣어 두세요"); } catch { setErr("복사하지 못했어요. 다시 눌러 주세요."); } };
  return (<>
    <header><div className="nar bar"><h1>설정</h1></div></header>
    <div className="nar pad">
      <div className="sec"><h2>알림</h2><Alarm box={box} say={say} /></div>
      <div className="sec"><h2>알림 시점</h2><p className="sub">여러 개 고를 수 있어요. 화장품처럼 오래 두는 것은 반년 전도 됩니다.</p>
        <div id="rem">{WHEN.map(([n, t]) => <button key={n} className="sw" role="switch" aria-checked={box.remind.includes(n)} onClick={() => setBox({ ...box, remind: box.remind.includes(n) ? box.remind.filter((x) => x !== n) : [...box.remind, n] })}>{t}<i /></button>)}</div></div>
      <div className="sec"><h2>가족과 함께 쓰기</h2><Family box={box} share={share} state={shareState} setShare={setShare} onTicket={onTicket} say={say} /></div>
      <div className="sec"><h2>내 기록 지키기</h2><p className="sub">{share ? "함께 쓰는 동안에는 가족의 폰에도 같은 목록이 있어요." : "기록은 이 폰의 지금 쓰는 인터넷 앱에만 저장됩니다."} 폰을 바꾸거나 인터넷 기록을 지우기 전에 복사해 두세요. 포장 사진은 복사되지 않아요.</p>
        <button className="soft" onClick={copy} disabled={!box.foods.length && !box.done.length}>기록 복사하기</button>
        {share ? null : paste === null ? <button className="soft" onClick={() => setPaste("")}>복사한 기록 되살리기</button> : <>
          <textarea className="fld" autoFocus rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="복사한 기록" placeholder="복사해 둔 기록을 여기에 붙여 넣으세요" />
          {paste.trim() && <p className={got ? "" : "late"} role="status">{got ? `음식 ${got.foods.length}개가 들어 있어요.${box.foods.length ? ` 지금 있는 ${box.foods.length}개는 없어집니다.` : ""}` : "기록이 아니거나 일부가 빠졌어요. 처음부터 끝까지 붙여 넣어 주세요."}</p>}
          <div className="two"><button className="soft" onClick={() => setPaste(null)}>취소</button><button className="go" disabled={!got} onClick={() => { if (got) { setBox(got); setPaste(null); say(`음식 ${got.foods.length}개를 되살렸어요`); } }}>되살리기</button></div></>}
        {err && <p className="late" role="alert">{err}</p>}</div>
      {share && <p className="sub" style={{ padding: "0 20px 20px" }}>기록 되살리기와 모두 지우기는 가족 냉장고까지 바꾸므로, 함께 쓰기를 그만둔 뒤에 할 수 있어요.</p>}
      {!share && (box.foods.length > 0 || box.done.length > 0) && <div className="sec"><h2>모두 지우기</h2>{wipe
        ? <><p>음식 {box.foods.length}개와 기록 {box.done.length}개를 지웁니다. 되돌릴 수 없어요.</p><div className="two"><button className="soft" onClick={() => setWipe(false)}>취소</button><button className="soft late" onClick={() => { setBox({ ...empty(), remind: box.remind, codes: box.codes }); clearPhotos().catch(() => {}); setWipe(false); say("모두 지웠어요"); }}>지우기</button></div></>
        : <button className="soft late" onClick={() => setWipe(true)}>음식과 기록 지우기</button>}</div>}
      <p className="sub" style={{ padding: "0 20px 20px" }}>먼저 먹자 1.14. 광고와 결제가 없는 생활 앱입니다. 바코드로 찾은 이름과 제품 정보는 식품의약품안전처(식품안전나라)와 Open Food Facts 자료, 앱을 쓰는 분들이 등록한 것입니다. 포장 글씨는 PaddleOCR로 이 폰 안에서 읽습니다.</p>
    </div>
  </>);
}
