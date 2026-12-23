"use client";
import { canon, merge, readRecs, stamp, toBox, uniqueIds, type Recs, type Ticket } from "./share-rules";
import type { Box } from "./store";

export type Share = Ticket & { rev: number; recs: Recs; /** 서버에 올라가 있는 내용 */ sent: string };
export const KEY = "eat-first:share";
const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const raw = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const rand = () => b64(crypto.getRandomValues(new Uint8Array(16)));
const aes = (k: string) => crypto.subtle.importKey("raw", raw(k), "AES-GCM", false, ["encrypt", "decrypt"]);
async function lock(k: string, r: Recs) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(k), new TextEncoder().encode(JSON.stringify(Object.values(r)))));
  const all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return b64(all);
}
async function unlock(k: string, s: string): Promise<Recs> {
  const u = raw(s), p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, await aes(k), u.slice(12)), r = readRecs(JSON.parse(new TextDecoder().decode(p)));
  if (!r) throw new Error("bad"); return r;
}
export class Ended extends Error {}
async function call(body: object): Promise<{ rev: number; data?: string; clash?: boolean }> {
  const r = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 404) throw new Ended("ended");
  const x = await r.json().catch(() => null);
  if (r.status === 409) return { ...x, clash: true };
  if (!r.ok) throw new Error(x?.error ?? "인터넷 연결을 확인해 주세요.");
  return x;
}
export const load = (): Share | null => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "null"); return x?.room && x?.key ? x : null; } catch { return null; } };
export function keep(s: Share | null) {
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {}
  try { // 아침 알림을 적을 때 가족이 바꾼 것도 보이도록 서비스 워커에게도 알려 준다
    const r = indexedDB.open("eat-first", 1); r.onupgradeneeded = () => r.result.createObjectStore("box");
    r.onsuccess = () => { const t = r.result.transaction("box", "readwrite"), o = t.objectStore("box"); s ? o.put({ room: s.room, key: s.key }, "share") : o.delete("share"); t.oncomplete = () => r.result.close(); };
  } catch {}
}
export const link = (s: Ticket) => `${location.origin}/#join=${s.room}.${s.key}`;

export async function create(box: Box): Promise<{ share: Share; box: Box }> {
  const b = uniqueIds(box), recs = stamp(b, {}), t = { room: rand(), key: rand() };
  const { rev } = await call({ op: "new", room: t.room, data: await lock(t.key, recs) });
  return { share: { ...t, rev, recs, sent: canon(recs) }, box: b };
}
export async function peek(t: Ticket): Promise<Share> {
  const x = await call({ op: "get", room: t.room }), recs = await unlock(t.key, x.data!);
  return { ...t, rev: x.rev, recs, sent: canon(recs) };
}
/** 들어가기. withMine 이면 이 폰의 음식도 합친다 */
export const join = (s: Share, mine: Box, withMine: boolean): { share: Share; box: Box } => {
  const recs = withMine ? merge(s.recs, stamp(uniqueIds(mine), {})) : s.recs;
  return { share: { ...s, recs }, box: toBox(recs, mine.remind) };
};
/** 서버와 한 번 맞춘다. 두 폰이 동시에 올리면 서버가 알려 주고, 합친 뒤 다시 올린다 */
export async function exchange(s: Share, now: () => Box, apply: (b: Box) => void): Promise<Share> {
  let x = await call({ op: "get", room: s.room, rev: s.rev });
  for (let i = 0; i < 5; i++) {
    let recs = stamp(now(), s.recs);
    if (x.data) {
      const got = await unlock(s.key, x.data);
      recs = merge(stamp(now(), s.recs), got); // 푸는 동안 이 폰에서 바뀐 것도 놓치지 않는다
      s = { ...s, rev: x.rev, sent: canon(got) };
      apply(toBox(recs, now().remind));
    }
    s = { ...s, recs };
    const text = canon(recs); if (text === s.sent) return s;
    x = await call({ op: "put", room: s.room, rev: s.rev, data: await lock(s.key, recs) });
    if (!x.clash) return { ...s, rev: x.rev, sent: text };
  }
  return s;
}
export const end = (s: Ticket) => call({ op: "end", room: s.room }).catch((e) => { if (!(e instanceof Ended)) throw e; });
