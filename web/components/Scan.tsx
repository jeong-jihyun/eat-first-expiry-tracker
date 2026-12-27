"use client";
import { useEffect, useRef, useState } from "react";
import { readBlurred } from "@/lib/blur-scan";
import { readCode } from "@/lib/share-rules";
import { Ic } from "./ui";

type Found = { rawValue: string; format: string }[];
type Reader = { detect: (x: ImageBitmapSource) => Promise<Found> };
const GOODS = ["ean_13", "ean_8", "upc_a", "upc_e"], OTHERS = ["code_128", "code_39", "codabar", "itf"];
let own: Promise<Reader | null> | undefined, reader: Promise<Reader> | undefined;
/** 폰에 들어 있는 바코드 읽기. 흐린 것도 잘 읽지만 없는 폰이 있다 */
const phone = () => (own ??= (async () => {
  try {
    const D = (window as any).BarcodeDetector, can: string[] = D ? await D.getSupportedFormats() : [];
    return can.includes("ean_13") ? (new D({ formats: [...GOODS, ...OTHERS].filter((f) => can.includes(f)) }) as Reader) : null;
  } catch { return null; }
})());
/** 앱이 갖고 있는 바코드 읽기. 이 화면을 열 때만 내려받는다 */
const get = () => (reader ??= (async () => {
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({ overrides: { locateFile: (p: string, pre: string) => (p.endsWith(".wasm") ? "/zxing_reader.wasm" : pre + p) } });
  return new BarcodeDetector({ formats: [...GOODS, ...OTHERS] as any }) as unknown as Reader;
})().catch((e) => { reader = undefined; throw e; }));

const paper = () => document.createElement("canvas");
/** 그림의 한 부분을 흑백으로 꺼내 흐린 바코드를 되살려 읽는다 */
function blurred(src: CanvasImageSource, c: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  c.width = 800; c.height = Math.round((800 * h) / w); const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, gray = new Uint8Array(c.width * c.height);
  for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
  return readBlurred(gray, c.width, c.height);
}
const FAR = "바코드에서 한 뼘쯤 떨어져 비춰 주세요", NOT = "상품 바코드가 아니에요. 도서관 스티커 같은 것은 읽지 않아요. 숫자 13자리가 적힌 바코드를 비춰 주세요.";

export default function Scan({ onCode, onClose }: { onCode: (c: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), frame = useRef<HTMLElement>(null), box = useRef<HTMLDialogElement>(null), [msg, setMsg] = useState("카메라를 켜는 중"), [dead, setDead] = useState(false), [torch, setTorch] = useState<boolean | null>(null), track = useRef<MediaStreamTrack | undefined>(undefined);
  const done = useRef(false), take = (c: string | null) => { if (!c || done.current) return false; done.current = true; navigator.vibrate?.(60); onCode(c); return true; };
  const pick = (f: Found) => { for (const x of f) { if (GOODS.includes(x.format) && take(readCode(x.rawValue))) return true; } return false; };
  useEffect(() => {
    let live = true, s: MediaStream | undefined, t = 0;
    box.current?.showModal();
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!live) return s.getTracks().forEach((x) => x.stop());
        const v = video.current!; v.srcObject = s; await v.play();
        track.current = s.getVideoTracks()[0]; const can = (track.current.getCapabilities?.() ?? {}) as { torch?: boolean; focusMode?: string[]; zoom?: { min: number; max: number } };
        if (can.torch) setTorch(false);
        // 가까이 대면 초점이 안 맞는다. 화면을 당겨 두어 조금 떨어져서 비추게 한다
        const set = (x: object) => track.current!.applyConstraints({ advanced: [x as MediaTrackConstraintSet] }).catch(() => {});
        if (can.zoom && can.zoom.max >= 2) await set({ zoom: 2 });
        if (can.focusMode?.includes("continuous")) await set({ focusMode: "continuous" });
        setMsg(FAR);
        const native = await phone(), c = paper(), wait = get().catch(() => null); let turn = 0;
        if (!native && !(await wait)) throw new Error("reader");
        const look = async () => {
          if (!live || done.current) return;
          const n = turn++;
          try {
            if (v.readyState >= 2) {
              if (native) { const f = await native.detect(v); if (pick(f)) return; if (f.length && live) setMsg(NOT); }
              // 폰의 읽기가 있으면 세 번에 한 번만 거든다
              if (!native || n % 3 === 1) { const f = await (await wait)?.detect(v); if (f && pick(f)) return; if (f?.length && live) setMsg(NOT); }
              if (n % 6 === 5 && frame.current && live) { // 화면의 네모 안만 꺼내 흐린 바코드로 다시 본다
                const a = v.getBoundingClientRect(), b = frame.current.getBoundingClientRect(), k = Math.max(a.width / v.videoWidth, a.height / v.videoHeight);
                const x = (b.left - a.left - (a.width - v.videoWidth * k) / 2) / k, y = (b.top - a.top - (a.height - v.videoHeight * k) / 2) / k;
                if (take(blurred(v, c, x, y, b.width / k, b.height / k))) return;
              }
              if (n === 45 && live) setMsg("아직 못 읽었어요. 글자가 또렷하게 보일 때까지 폰을 천천히 뒤로 빼 주세요.");
            }
          } catch {}
          t = window.setTimeout(look, 120);
        };
        look();
      } catch (e) {
        if (!live) return; setDead(true);
        setMsg((e as Error)?.name === "NotAllowedError" ? "카메라를 허용하지 않아 볼 수 없어요. 아래 버튼으로 사진을 찍어 읽을 수 있어요." : "이 화면에서는 카메라를 바로 켤 수 없어요. 아래 버튼으로 사진을 찍어 읽을 수 있어요.");
      }
    })();
    return () => { live = false; clearTimeout(t); s?.getTracks().forEach((x) => x.stop()); };
  }, []);
  const light = async () => { try { await track.current!.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); } catch { setTorch(null); } };
  const photo = async (f?: File) => {
    if (!f) return; setMsg("사진에서 찾는 중");
    try {
      const b = await createImageBitmap(f), native = await phone(); let other = false;
      for (const r of [native, await get().catch(() => null)]) if (r) { const x = await r.detect(b).catch(() => [] as Found); if (pick(x)) return; other ||= x.length > 0; }
      const c = paper(), W = b.width, H = b.height; // 흐린 바코드: 가운데부터 크기를 바꿔 가며 본다
      if (!other) for (const k of [0.9, 0.6, 0.4]) for (const at of [0.5, 0.35, 0.65]) { const w = W * k, h = Math.min(H, w * 0.7), y = Math.max(0, Math.min(H - h, H * at - h / 2)); await new Promise((ok) => setTimeout(ok)); if (take(blurred(b, c, (W - w) / 2, y, w, h))) return; }
      setMsg(other ? NOT : "바코드를 찾지 못했어요. 한 뼘쯤 떨어져 글자가 또렷할 때 찍어 주세요.");
    } catch { setMsg("사진을 읽지 못했어요. 다시 찍어 주세요."); }
  };
  return (
    <dialog ref={box} className="scan" aria-label="바코드 찍기" onCancel={(e) => { if (e.target !== e.currentTarget) return; /* 사진 고르기를 취소한 것 */ e.preventDefault(); onClose(); }}>
      <div className="stop"><h2>바코드 찍기</h2><button onClick={onClose} aria-label="닫기"><Ic n="close" /></button></div>
      <div className={`view ${dead ? "dead" : ""}`}><video ref={video} playsInline muted />{!dead && <i ref={frame} />}{!dead && torch !== null && <button className="torch" aria-label="손전등" aria-pressed={torch} onClick={light}><Ic n="torch" /></button>}</div>
      <p role="status">{msg}</p>
      <label className="soft shot">사진으로 읽기<input type="file" accept="image/*" capture="environment" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} /></label>
    </dialog>
  );
}
