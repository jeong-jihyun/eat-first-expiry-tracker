import { generateVAPIDKeys, sendNotification } from "web-push";
import type { Device } from "./push-rules";

/** Supabase 표를 읽고 쓰는 가장 작은 도구. 서버에서만 쓴다 */
export async function db<T>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("알림 서버 설정이 없습니다");
  const r = await fetch(`${url}/rest/v1/${path}`, {
    method: init.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(8000), body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}), ...(init.prefer ? { Prefer: init.prefer } : {}) },
  });
  if (!r.ok) throw new Error(`db ${r.status} ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return (t ? JSON.parse(t) : null) as T;
}
type Keys = { public_key: string; private_key: string };
let kept: Keys | undefined;
export async function keys(): Promise<Keys> {
  if (kept) return kept;
  const get = async () => (await db<Keys[]>("eat_server?id=eq.1&select=public_key,private_key"))[0];
  let k = await get();
  if (!k) { // 처음 한 번만 만든다. 동시에 두 번 만들어도 먼저 들어간 것을 쓴다
    const v = generateVAPIDKeys();
    await db("eat_server?on_conflict=id", { method: "POST", prefer: "resolution=ignore-duplicates", body: { id: 1, public_key: v.publicKey, private_key: v.privateKey } });
    k = await get();
  }
  return (kept = k);
}
/** 신호만 보낸다. 무엇을 먹을지는 폰에 있는 기록으로 폰이 적는다. gone: 더는 받을 수 없는 기기 */
export async function ring(d: Device, kind: "daily" | "test"): Promise<"ok" | "gone" | "fail"> {
  const k = await keys();
  try {
    await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify({ kind }), { vapidDetails: { subject: "https://eat-first-app.vercel.app", publicKey: k.public_key, privateKey: k.private_key }, TTL: kind === "test" ? 120 : 14 * 3600, urgency: kind === "test" ? "high" : "normal", timeout: 8000 });
    return "ok";
  } catch (e: any) {
    if (e?.statusCode === 404 || e?.statusCode === 410) return "gone";
    console.warn("[push]", new URL(d.endpoint).hostname, e?.statusCode ?? e?.message, String(e?.body ?? "").slice(0, 120));
    return "fail";
  }
}
export const forget = (endpoint: string) => db(`eat_push?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: "DELETE" });
