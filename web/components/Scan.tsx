"use client";
import { useEffect, useRef, useState } from "react";
import { readCode } from "@/lib/share-rules";
import { Ic } from "./ui";

type Found = { rawValue: string }[];
type Reader = { detect: (x: ImageBitmapSource) => Promise<Found> };
let reader: Promise<Reader> | undefined;
/** 바코드 읽는 도구. 이 화면을 열 때만 내려받는다 */
const get = () => (reader ??= (async () => {
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({ overrides: { locateFile: (p: string, pre: string) => (p.endsWith(".wasm") ? "/zxing_reader.wasm" : pre + p) } });
  return new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] }) as unknown as Reader;
})().catch((e) => { reader = undefined; throw e; }));

export default function Scan({ onCode, onClose }: { onCode: (c: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDialogElement>(null), [msg, setMsg] = useState("카메라를 켜는 중"), [dead, setDead] = useState(false), [torch, setTorch] = useState<boolean | null>(null), track = useRef<MediaStreamTrack | undefined>(undefined);
  const done = useRef(false), pick = (f: Found) => { for (const x of f) { const c = readCode(x.rawValue); if (c && !done.current) { done.current = true; navigator.vibrate?.(60); onCode(c); return true; } } return false; };
  useEffect(() => {
    let live = true, s: MediaStream | undefined, t = 0;
    box.current?.showModal();
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } } });
        if (!live) return s.getTracks().forEach((x) => x.stop());
        const v = video.current!; v.srcObject = s; await v.play();
        track.current = s.getVideoTracks()[0]; if ((track.current.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch(false);
        const r = await get(); setMsg("바코드를 네모 안에 맞춰 주세요");
        const look = async () => { if (!live || done.current) return; try { if (v.readyState >= 2 && pick(await r.detect(v))) return; } catch {} t = window.setTimeout(look, 160); };
        look();
      } catch (e) {
        if (!live) return; setDead(true);
        setMsg((e as Error)?.name === "NotAllowedError" ? "카메라를 허용하지 않아 볼 수 없어요. 아래 버튼으로 사진을 찍어 읽을 수 있어요." : "이 화면에서는 카메라를 바로 켤 수 없어요. 아래 버튼으로 사진을 찍어 읽을 수 있어요.");
      }
    })();
    return () => { live = false; clearTimeout(t); s?.getTracks().forEach((x) => x.stop()); };
  }, []);
  const light = async () => { try { await track.current!.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); } catch { setTorch(null); } };
  const photo = async (f?: File) => { if (!f) return; setMsg("사진에서 찾는 중"); try { const b = await createImageBitmap(f); if (!pick(await (await get()).detect(b))) setMsg("바코드를 찾지 못했어요. 더 가까이에서 밝게 찍어 주세요."); } catch { setMsg("사진을 읽지 못했어요. 다시 찍어 주세요."); } };
  return (
    <dialog ref={box} className="scan" aria-label="바코드 찍기" onCancel={(e) => { if (e.target !== e.currentTarget) return; /* 사진 고르기를 취소한 것 */ e.preventDefault(); onClose(); }}>
      <div className="stop"><h2>바코드 찍기</h2><button onClick={onClose} aria-label="닫기"><Ic n="close" /></button></div>
      <div className={`view ${dead ? "dead" : ""}`}><video ref={video} playsInline muted />{!dead && <i />}{!dead && torch !== null && <button className="torch" aria-label="손전등" aria-pressed={torch} onClick={light}><Ic n="torch" /></button>}</div>
      <p role="status">{msg}</p>
      <label className="soft shot">사진으로 읽기<input type="file" accept="image/*" capture="environment" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} /></label>
    </dialog>
  );
}
