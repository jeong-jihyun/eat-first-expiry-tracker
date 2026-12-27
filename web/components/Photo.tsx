"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { shrink } from "@/lib/photos";
import { Ic } from "./ui";

export const useUrl = (b?: Blob | null) => { const [url, set] = useState(""); useEffect(() => { if (!b) return set(""); const u = URL.createObjectURL(b); set(u); return () => URL.revokeObjectURL(u); }, [b]); return url; };

/** 포장 사진을 화면 가득 본다. 누르면 두 배로 커진다 */
export function Viewer({ url, onClose }: { url: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [big, setBig] = useState(false);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  // 누른 곳이 화면 가운데에 오게 키운다. 자판으로 누르면 가운데를 키운다
  const zoom = (b: HTMLElement, x: number, y: number) => {
    const r = b.getBoundingClientRect(), pan = b.parentElement!, fx = x || y ? (x - r.left) / r.width : 0.5, fy = x || y ? (y - r.top) / r.height : 0.5;
    flushSync(() => setBig(!big)); pan.scrollTo(b.offsetWidth * fx - pan.clientWidth / 2, b.offsetHeight * fy - pan.clientHeight / 2);
  };
  return (<dialog ref={ref} className="scan shotview" aria-label="포장 사진" onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }} onClick={(e) => e.stopPropagation()}>
    <div className="stop"><h2>포장 사진</h2><button type="button" onClick={onClose} aria-label="닫기"><Ic n="close" /></button></div>
    <div className="pan"><button type="button" onClick={(e) => zoom(e.currentTarget, e.clientX, e.clientY)} aria-label={big ? "작게 보기" : "크게 보기"} style={{ width: big ? "240%" : "100%" }}><img src={url} alt="포장 뒷면" /></button></div>
    <p>{big ? "밀어서 다른 곳을 볼 수 있어요. 누르면 작아져요." : "사진을 누르면 커져요."}</p>
  </dialog>);
}
/** 음식 넣기 화면의 포장 사진 칸 */
export function PhotoField({ photo, onChange, busy }: { photo?: Blob | null; /** 줄인 사진과 찍은 그대로의 사진 */ onChange: (b: Blob | null, raw?: File) => void; busy: string }) {
  const url = useUrl(photo), [see, setSee] = useState(false), [msg, setMsg] = useState("");
  const pick = async (f?: File) => { if (!f) return; setMsg("사진을 담는 중"); try { onChange(await shrink(f), f); setMsg(""); } catch { setMsg("사진을 담지 못했어요. 다시 찍어 주세요."); } };
  const file = <input type="file" accept="image/*" capture="environment" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />;
  return (<div className="sec"><h2>포장 사진</h2><p className="sub">원재료와 영양정보가 적힌 뒷면을 찍으면 이름과 정보를 채우고 사진도 남겨요. 사진은 이 폰에만 있어요.</p>
    {url ? <div className="shotrow"><button type="button" onClick={() => setSee(true)} aria-label="포장 사진 크게 보기"><img src={url} alt="" /></button><label className="soft pickone">다시 찍기{file}</label><button type="button" className="soft late" onClick={() => onChange(null)}>지우기</button></div>
      : <label className="soft pickone">포장 사진 찍기{file}</label>}
    {(msg || busy) && <p className="sub" role="status">{msg || busy}</p>}{see && url && <Viewer url={url} onClose={() => setSee(false)} />}</div>);
}
