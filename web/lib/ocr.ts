import type { Line } from "./label";
let worker: Worker | undefined;
const get = () => (worker ??= new Worker(new URL("./ocr.worker.ts", import.meta.url), { type: "module" }));
/** 글씨 읽는 파일을 미리 받아 둔다 */
export const warmUp = () => { try { get().postMessage("warm"); } catch {} };
/** 사진의 글씨를 줄마다 읽는다 */
export async function readText(f: Blob): Promise<Line[]> {
  const b = await createImageBitmap(f), k = Math.min(1, 2600 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, c.width, c.height); b.close();
  const { data } = g.getImageData(0, 0, c.width, c.height), w = get();
  return new Promise((ok, no) => {
    const end = () => { clearTimeout(t); w.onmessage = w.onerror = null; }, drop = (e: unknown) => { end(); w.terminate(); if (worker === w) worker = undefined; no(e); }, t = setTimeout(() => drop(new Error("time")), 90000);
    w.onmessage = (e) => { if (e.data.error) return drop(new Error(e.data.error)); end(); ok(e.data.lines); }; w.onerror = drop;
    w.postMessage({ d: data, w: c.width, h: c.height }, [data.buffer]);
  });
}
