"use client";
import { reminderDays } from "./reminders";
import type { Box } from "./store";

/** ios: 홈 화면에 추가해야 함, inapp: 카카오톡 같은 앱 안의 화면, none: 알림을 못 받는 인터넷 앱 */
export type State = "ios" | "inapp" | "none" | "denied" | "off" | "on";
const ON = "eat-first:push", SENT = "eat-first:push-days";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

/** 알림을 적을 때 쓰도록 폰 안의 다른 칸에도 기록을 둔다 (서비스 워커는 localStorage 를 못 읽는다) */
export function mirror(box: Box) {
  try {
    const r = indexedDB.open("eat-first", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("box");
    r.onsuccess = () => { const t = r.result.transaction("box", "readwrite"); t.objectStore("box").put(box, "now"); t.oncomplete = () => r.result.close(); };
  } catch {}
}
export async function state(): Promise<State> {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua)) return "inapp";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return ios ? "ios" : "none";
  if (Notification.permission === "denied") return "denied";
  const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
  return sub && get(ON) && Notification.permission === "granted" ? "on" : "off";
}
async function call(method: string, body: object, keepalive = false) {
  const r = await fetch("/api/push", { method, keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "알림 서버에 닿지 못했어요.");
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function enable(box: Box) {
  if ((await Notification.requestPermission()) !== "granted") throw new Error(Notification.permission === "denied" ? "알림이 막혀 있어요." : "알림을 허용해야 켤 수 있어요.");
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const reg = await navigator.serviceWorker.ready;
  const r = await fetch("/api/push"); if (!r.ok) throw new Error("알림 서버에 닿지 못했어요. 잠시 뒤 다시 눌러 주세요.");
  const key = bytes((await r.json()).key);
  let sub = await reg.pushManager.getSubscription();
  const now = sub?.options.applicationServerKey; // 서버 열쇠가 바뀌었으면 새로 등록한다
  if (sub && now && new Uint8Array(now).join() !== key.join()) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  mirror(box);
  const days = reminderDays(box); await call("PUT", { device: sub.toJSON(), days });
  set(ON, "1"); set(SENT, days.join());
}
export async function disable() {
  set(ON, null); set(SENT, null);
  const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
  if (sub) { await call("DELETE", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
/** 음식이 바뀌면 알림 날짜도 맞춘다. 달라진 것이 없으면 보내지 않는다 */
export async function sync(box: Box, test = false) {
  if (!get(ON)) return;
  const days = reminderDays(box); if (!test && get(SENT) === days.join()) return;
  const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
  if (!sub) { set(ON, null); if (test) throw new Error("알림 등록이 풀렸어요. 다시 켜 주세요."); return; }
  await call("PUT", { device: sub.toJSON(), days, ...(test ? { test } : {}) }, !test); set(SENT, days.join());
}
