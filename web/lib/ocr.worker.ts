/// <reference lib="webworker" />
/**
 * 포장 글씨를 폰 안에서 읽는다 (PaddleOCR PP-OCRv5 한글판). 사진은 서버로 보내지 않는다.
 * 1) det: 글씨가 있는 자리를 칠한 그림을 얻어 줄마다 상자를 만든다  2) rec: 한 줄씩 잘라 글자로 바꾼다
 */
import * as ort from "onnxruntime-web/wasm";
import type { Line } from "./label";

const HOME = "/ocr-v1/";
type Kit = { det: ort.InferenceSession; rec: ort.InferenceSession; chars: string[] };
let kit: Promise<Kit> | undefined;
const load = () => (kit ??= (async () => {
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: new URL(HOME + "ort.mjs", self.location.origin).href, wasm: new URL(HOME + "ort.wasm", self.location.origin).href };
  const get = async (f: string) => { const r = await fetch(new URL(HOME + f, self.location.origin)); if (!r.ok) throw new Error(f); return r; };
  const [d, r, t] = await Promise.all([get("det.onnx").then((x) => x.arrayBuffer()), get("rec.onnx").then((x) => x.arrayBuffer()), get("dict.txt").then((x) => x.text())]);
  return { det: await ort.InferenceSession.create(d), rec: await ort.InferenceSession.create(r), chars: [...t.replace(/\n$/, "").split("\n"), " "] };
})().catch((e) => { kit = undefined; throw e; }));

type Img = { d: Uint8ClampedArray; w: number; h: number };
/** 그림의 (x, y)를 부드럽게 읽어 넣는다 */
function at(m: Img, x: number, y: number, out: number[]) {
  x = Math.max(0, Math.min(m.w - 1.001, x)); y = Math.max(0, Math.min(m.h - 1.001, y));
  const a = x | 0, b = y | 0, u = x - a, v = y - b, i = (b * m.w + a) * 4, j = i + m.w * 4;
  for (let c = 0; c < 3; c++) out[c] = (m.d[i + c] * (1 - u) + m.d[i + 4 + c] * u) * (1 - v) + (m.d[j + c] * (1 - u) + m.d[j + 4 + c] * u) * v;
}
/** 돌아간 상자(가운데, 너비, 높이, 기울기)를 W x H 로 펴서 숫자로 바꾼다. 색 차례는 BGR */
function cut(m: Img, b: { x: number; y: number; w: number; h: number; t: number }, W: number, H: number, mean: number[], std: number[]) {
  const out = new Float32Array(3 * W * H), cos = Math.cos(b.t), sin = Math.sin(b.t), n = Math.max(1, Math.min(4, Math.round(b.h / H))), p = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, l = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { // 크게 줄일 때는 여러 점을 섞는다
      const dx = ((x + (j + 0.5) / n) / W - 0.5) * b.w, dy = ((y + (i + 0.5) / n) / H - 0.5) * b.h; at(m, b.x + dx * cos - dy * sin - 0.5, b.y + dx * sin + dy * cos - 0.5, p); r += p[0]; g += p[1]; l += p[2];
    }
    const k = y * W + x, q = 255 * n * n; out[k] = (l / q - mean[0]) / std[0]; out[W * H + k] = (g / q - mean[1]) / std[1]; out[2 * W * H + k] = (r / q - mean[2]) / std[2];
  }
  return out;
}
async function read(m: Img): Promise<Line[]> {
  const { det, rec, chars } = await load(), k = Math.min(1, 1280 / Math.max(m.w, m.h)), W = Math.max(32, Math.round((m.w * k) / 32) * 32), H = Math.max(32, Math.round((m.h * k) / 32) * 32);
  const x = cut(m, { x: m.w / 2, y: m.h / 2, w: m.w, h: m.h, t: 0 }, W, H, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);
  const p = (await det.run({ [det.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, H, W]) }))[det.outputNames[0]].data as Float32Array;
  // 이어진 점끼리 묶고, 퍼진 방향으로 기울기를 잰다
  const seen = new Uint8Array(W * H), boxes: { x: number; y: number; w: number; h: number; t: number }[] = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || p[s] <= 0.3) continue;
    const q = [s]; seen[s] = 1; let sum = 0, mx = 0, my = 0;
    for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % W, cy = (c / W) | 0; sum += p[c]; mx += cx; my += cy; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy, z = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[z] && p[z] > 0.3) { seen[z] = 1; q.push(z); } } }
    const n = q.length; if (n < 24 || sum / n < 0.55) continue; mx /= n; my /= n;
    let a = 0, b = 0, c = 0; for (const z of q) { const dx = (z % W) - mx, dy = ((z / W) | 0) - my; a += dx * dx; b += dy * dy; c += dx * dy; }
    let t = 0.5 * Math.atan2(2 * c, a - b); if (Math.max(a, b) < 4 * Math.min(a, b) && Math.abs(t) > 0.35) t = 0; // 짧은 글씨는 방향을 믿을 수 없다
    if (Math.abs(t) > Math.PI / 4) continue; // 세로로 선 글씨는 읽지 않는다
    const cos = Math.cos(t), sin = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const z of q) { const dx = (z % W) - mx, dy = ((z / W) | 0) - my, u = dx * cos + dy * sin, v = -dx * sin + dy * cos; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const w = u1 - u0 + 1, h = v1 - v0 + 1; if (h < 4) continue;
    const grow = (w * h * 1.6) / (w + h), u = (u0 + u1) / 2, v = (v0 + v1) / 2; // 칠한 자리는 글씨보다 작다. 넓혀서 자른다
    boxes.push({ x: ((mx + u * cos - v * sin + 0.5) * m.w) / W, y: ((my + u * sin + v * cos + 0.5) * m.h) / H, w: ((w + grow) * m.w) / W, h: ((h + grow) * m.h) / H, t });
  }
  const out: Line[] = [];
  for (const b of boxes.sort((a, z) => z.w - a.w).slice(0, 90)) {
    const w = Math.max(48, Math.min(2400, Math.round((b.w * 48) / b.h))), r = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor("float32", cut(m, b, w, 48, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]), [1, 3, 48, w]) }))[rec.outputNames[0]];
    const y = r.data as Float32Array, [, T, C] = r.dims; let text = "", conf = 0, n = 0, last = 0;
    for (let i = 0; i < T; i++) { let j = 0; for (let c = 1; c < C; c++) if (y[i * C + c] > y[i * C + j]) j = c; if (j && j !== last) { text += chars[j] ?? ""; conf += y[i * C + j]; n++; } last = j; }
    text = text.trim(); if (text && conf / n > 0.6) out.push({ x: b.x - b.w / 2, y: b.y, w: b.w, h: b.h, text, conf: conf / n });
  }
  return out;
}
self.onmessage = async (e: MessageEvent<Img | "warm">) => {
  if (e.data === "warm") { load().catch(() => {}); return; }
  try { self.postMessage({ lines: await read(e.data) }); } catch (x) { self.postMessage({ error: String(x) }); }
};
