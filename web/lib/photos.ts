import type { Info } from "./product";
/** 포장 사진. 크기가 커서 목록과 따로, 이 폰 안의 저장소에만 둔다. 이름표는 음식 번호 */
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("eat-first-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photo"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction("photo", mode), r = work(t.objectStore("photo")); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
export const getPhoto = (id: number) => run<Blob>("readonly", (s) => s.get(id));
export const putPhoto = (id: number, b: Blob | null) => run("readwrite", (s) => { if (b) s.put(b, id); else s.delete(id); });
export const clearPhotos = () => run("readwrite", (s) => { s.clear(); });
/** 포장에서 읽은 제품 정보. 같은 바코드를 다시 찍으면 바로 보여 준다 */
export const getGoods = (code: string) => run<Info>("readonly", (s) => s.get(`goods:${code}`));
export const putGoods = (code: string, x: Info) => run("readwrite", (s) => { s.put(x, `goods:${code}`); });
/** 냉장고에 없는 음식의 사진을 지운다. 앱을 새로 열 때만 한다 (방금 지운 것은 되돌릴 수 있게) */
export const sweepPhotos = async (ids: number[]) => { const keep = new Set(ids), all = (await run<IDBValidKey[]>("readonly", (s) => s.getAllKeys())) ?? []; const old = all.filter((k) => typeof k === "number" && !keep.has(k)); if (old.length) await run("readwrite", (s) => { old.forEach((k) => s.delete(k)); }); };

/** 글씨가 읽힐 만큼만 남기고 줄인다 */
export async function shrink(f: Blob, max = 1800): Promise<Blob> {
  const b = await createImageBitmap(f), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, c.width, c.height); b.close();
  return new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("photo"))), "image/jpeg", 0.82));
}
