"use client";
import { useEffect, useRef, useState } from "react";
import { create, end, Ended, join, link, peek, type Share } from "@/lib/share-client";
import { readTicket, type Ticket } from "@/lib/share-rules";
import type { Box } from "@/lib/store";
import { Fridge } from "./ui";

type Set = (s: Share | null, b?: Box) => void;
const why = (e: unknown, other: string) => (e instanceof Error && /[가-힣]/.test(e.message) ? e.message : other);

/** 설정 화면의 '가족과 함께 쓰기' */
export default function Family({ box, share, state, setShare, onTicket, say }: { box: Box; share: Share | null; state: string; setShare: Set; onTicket: (t: Ticket) => void; say: (t: string) => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [paste, setPaste] = useState<string | null>(null), [leave, setLeave] = useState(false);
  const run = async (job: () => Promise<void>) => { setBusy(true); setErr(""); try { await job(); } catch (e) { setErr(why(e, "하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.")); } setBusy(false); };
  const start = () => run(async () => { const x = await create(box); setShare(x.share, x.box); say("시작했어요. 가족에게 링크를 보내세요"); });
  const give = async () => {
    const url = link(share!), text = "우리 집 냉장고를 함께 봐요";
    try { if (navigator.share) await navigator.share({ title: "먼저 먹자", text, url }); else { await navigator.clipboard.writeText(url); say("링크를 복사했어요. 가족에게 붙여 넣어 보내세요"); } }
    catch (e) { if ((e as Error)?.name !== "AbortError") setErr("링크를 보내지 못했어요. 다시 눌러 주세요."); }
  };
  if (share) return (<>
    <p className="lit">함께 쓰는 중이에요</p><p className="sub" role="status">{state}</p>
    <button className="go" onClick={give}>가족에게 링크 보내기</button>
    <p className="sub">이 링크를 가진 사람은 누구나 냉장고를 보고 고칠 수 있어요. 가족에게만 보내세요.</p>
    {leave ? <div className="how"><p>어떻게 그만둘까요?</p><p>나만 나가도 지금 목록은 이 폰에 남아요. 모두 끝내면 링크도 쓸 수 없게 돼요.</p>
      <div className="two"><button className="soft" onClick={() => { setShare(null); setLeave(false); say("혼자 쓰기로 바꿨어요"); }}>나만 나가기</button><button className="soft late" disabled={busy} onClick={() => run(async () => { await end(share); setShare(null); setLeave(false); say("함께 쓰기를 끝냈어요"); })}>모두 끝내기</button></div><button className="soft" onClick={() => setLeave(false)}>계속 함께 쓰기</button></div>
      : <button className="soft" onClick={() => setLeave(true)}>그만두기</button>}
    {err && <p className="late" role="alert">{err}</p>}
  </>);
  return (<>
    <p className="sub">링크 하나로 가족이 같은 냉장고를 봅니다. 가입은 없어요. 음식 목록은 암호로 바꿔 서버에 두고, 링크를 가진 사람만 풀 수 있어요.</p>
    <button className="go" disabled={busy} onClick={start}>{busy ? "준비하는 중" : "함께 쓰기 시작"}</button>
    {paste === null ? <button className="soft" onClick={() => setPaste("")}>받은 링크로 들어가기</button> : <>
      <input className="fld" autoFocus value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="받은 링크" placeholder="받은 링크를 붙여 넣으세요" autoComplete="off" />
      {paste.trim() && !readTicket(paste) && <p className="late" role="status">초대 링크가 아니에요. 끝까지 복사했는지 봐 주세요.</p>}
      <div className="two"><button className="soft" onClick={() => setPaste(null)}>취소</button><button className="go" disabled={!readTicket(paste)} onClick={() => { onTicket(readTicket(paste)!); setPaste(null); }}>들어가기</button></div></>}
    {err && <p className="late" role="alert">{err}</p>}
  </>);
}

/** 초대 링크를 열었을 때 */
export function Invite({ ticket, box, now, setShare, onClose, say }: { ticket: Ticket; box: Box; now: Share | null; setShare: Set; onClose: () => void; say: (t: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null), [got, setGot] = useState<Share | null>(null), [err, setErr] = useState(""), [copied, setCopied] = useState(false);
  const ua = navigator.userAgent, kakao = /KAKAOTALK/i.test(ua), inapp = kakao || /NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua), mine = box.foods.length;
  useEffect(() => { ref.current?.showModal(); peek(ticket).then(setGot, (e) => setErr(e instanceof Ended ? "이미 끝난 냉장고예요. 가족에게 새 링크를 받아 주세요." : e?.name === "OperationError" ? "링크가 잘렸거나 바뀌었어요. 다시 받아 주세요." : "냉장고를 불러오지 못했어요. 인터넷 연결을 확인하고 링크를 다시 열어 주세요.")); }, [ticket]);
  const enter = (withMine: boolean) => { const x = join(got!, box, withMine); setShare(x.share, x.box); onClose(); say("가족 냉장고에 들어왔어요"); };
  const n = got ? Object.values(got.recs).filter((r) => r.s === "in").length : 0;
  return (
    <dialog ref={ref} aria-labelledby="iv" onCancel={(e) => { e.preventDefault(); onClose(); }}><div id="dbox"><i className="grip" />
      <div className="inv"><Fridge plus /><h2 id="iv" style={{ fontSize: 23 }}>가족 냉장고에 초대받았어요</h2><p className="sub" role="status" style={{ marginTop: 4 }}>{got ? `음식 ${n}개가 들어 있어요.` : err ? "" : "냉장고를 여는 중"}</p></div>
      {err && <p className="late" role="alert">{err}</p>}
      {inapp && <div className="how"><p>지금은 다른 앱 안에서 열려 있어요.</p><p>여기서 들어가면 크롬이나 홈 화면의 앱에서는 이 냉장고가 보이지 않아요. 늘 쓰는 인터넷 앱에서 열어 주세요.</p>
        {kakao ? <a className="go" href={`kakaotalk://web/openExternal?url=${encodeURIComponent(link(ticket))}`}>인터넷 앱으로 열기</a> : <button className="go" onClick={() => navigator.clipboard.writeText(link(ticket)).then(() => setCopied(true), () => {})}>{copied ? "복사했어요. 인터넷 앱에 붙여 넣으세요" : "링크 복사하기"}</button>}</div>}
      {now && got && <p>지금 함께 쓰던 냉장고에서는 나가게 돼요.</p>}
      <div style={{ display: "grid", gap: 10 }}>
        {got && (mine ? <><button className={inapp ? "soft" : "go"} onClick={() => enter(true)}>이 폰의 음식 {mine}개도 합쳐서 들어가기</button><button className="soft" onClick={() => enter(false)}>가족 냉장고만 쓰기 (이 폰의 {mine}개는 지움)</button></> : <button className={inapp ? "soft" : "go"} onClick={() => enter(false)}>{inapp ? "그래도 여기서 들어가기" : "들어가기"}</button>)}
        <button className="soft" onClick={onClose}>{err ? "닫기" : "들어가지 않기"}</button></div>
    </div></dialog>
  );
}
