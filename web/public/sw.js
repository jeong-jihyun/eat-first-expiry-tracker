// 1) 인터넷이 없어도 앱이 열리게 화면을 폰에 담아 둔다  2) 알림 글을 적는다
const SHELL = "eat-first-shell", FILES = "eat-first-files", KEEP = 260;
const isFile = (u) => u.origin === location.origin && (u.pathname.startsWith("/_next/static/") || /^\/(icon|badge|zxing|fridge)[\w-]*\.(png|wasm|webp)$/.test(u.pathname));
async function putFile(url, res) {
  const c = await caches.open(FILES); await c.put(url, res);
  const all = await c.keys(); for (const old of all.slice(0, Math.max(0, all.length - KEEP))) await c.delete(old); // 오래된 것부터 비운다
}
/** 지금 화면과 그 화면이 쓰는 파일을 모두 담는다. 파일을 다 받은 뒤에만 화면을 바꿔, 반만 담긴 화면이 남지 않게 한다 */
async function store(res, more = []) {
  const html = await res.clone().text(), c = await caches.open(FILES);
  const urls = new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)].map((m) => new URL(m[0], location.origin).href).concat(more.filter((x) => { try { return isFile(new URL(x)); } catch { return false; } })));
  await Promise.all([...urls].map(async (u) => { if (await c.match(u)) return; const r = await fetch(u); if (!r.ok) throw new Error(u); await putFile(u, r); }));
  await (await caches.open(SHELL)).put("/", res);
}
async function page(e) {
  const kept = await (await caches.open(SHELL)).match("/");
  const net = fetch(e.request).then((r) => { if (r.ok && !r.redirected) e.waitUntil(store(r.clone()).catch(() => {})); return r; });
  if (!kept) return net;
  net.catch(() => {}); // 느리면 3초만 기다리고 담아 둔 화면을 보여 준다
  return Promise.race([net.then((r) => (r.status >= 500 ? kept : r)).catch(() => kept), new Promise((ok) => setTimeout(ok, 3000, kept))]);
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate" && u.origin === location.origin && u.pathname === "/") e.respondWith(page(e));
  else if (isFile(u)) e.respondWith(caches.match(e.request.url, { cacheName: FILES }).then((hit) => hit ?? fetch(e.request).then((r) => { if (r.status === 200) e.waitUntil(putFile(e.request.url, r.clone()).catch(() => {})); return r; })));
});
self.addEventListener("message", (e) => { if (Array.isArray(e.data?.keep)) e.waitUntil(fetch("/", { cache: "no-cache" }).then((r) => { if (r.ok) return store(r, e.data.keep); }).catch(() => {})); });

// 알림 신호를 받으면 이 폰에 있는 기록을 읽어 글을 적는다. 음식 이름은 서버를 거치지 않는다.
const DAY = 864e5;
const toDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const readBox = () => new Promise((ok) => {
  const r = indexedDB.open("eat-first", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("box");
  r.onerror = () => ok(null);
  r.onsuccess = () => { try { const g = r.result.transaction("box").objectStore("box").get("now"); g.onsuccess = () => { ok(g.result ?? null); r.result.close(); }; g.onerror = () => ok(null); } catch { ok(null); } };
});
const readShare = () => new Promise((ok) => {
  const r = indexedDB.open("eat-first", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("box"); r.onerror = () => ok(null);
  r.onsuccess = () => { try { const g = r.result.transaction("box").objectStore("box").get("share"); g.onsuccess = () => { ok(g.result ?? null); r.result.close(); }; g.onerror = () => ok(null); } catch { ok(null); } };
});
/** 함께 쓰는 중이면 가족이 바꾼 목록을 받아서 본다. 못 받으면 폰에 있는 것으로 적는다 */
async function withFamily(box) {
  const s = await readShare(); if (!s || !box) return box;
  try {
    const r = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "get", room: s.room }), signal: AbortSignal.timeout(6000) });
    if (!r.ok) return box;
    const raw = (x) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), u = raw((await r.json()).data);
    const key = await crypto.subtle.importKey("raw", raw(s.key), "AES-GCM", false, ["decrypt"]), p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, key, u.slice(12));
    return { ...box, foods: JSON.parse(new TextDecoder().decode(p)).filter((x) => x.s === "in") };
  } catch { return box; }
}
function left(f) {
  let due = toDate(f.date);
  if (f.opened && f.within) { const o = toDate(f.opened); o.setDate(o.getDate() + f.within); if (o < due) due = o; }
  const n = new Date(); return Math.round((due - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / DAY);
}
const label = (n) => (n === 0 ? "오늘까지" : n === 1 ? "내일까지" : `${n}일 남음`);
function words(box) {
  const all = (box?.foods ?? []).map((f) => ({ name: f.name, n: left(f) })).filter((f) => f.n >= 0).sort((a, b) => a.n - b.n);
  const hit = all.filter((f) => box.remind.includes(f.n)), list = hit.length ? hit : all.slice(0, 1);
  if (!list.length) return ["먼저 먹자", "냉장고에 먼저 먹을 음식이 있는지 확인해 보세요."];
  if (list.length === 1) return [`${list[0].name}, ${label(list[0].n)}`, list[0].n === 0 ? "오늘 드세요." : "잊기 전에 챙겨 드세요."];
  return [`먼저 먹을 음식 ${list.length}개`, list.slice(0, 4).map((f) => `${f.name}, ${label(f.n)}`).join("\n") + (list.length > 4 ? `\n그 밖에 ${list.length - 4}개` : "")];
}
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let kind = "daily"; try { kind = e.data.json().kind; } catch {}
  let [title, body] = words(await withFamily(await readBox()));
  if (kind === "test") { body = `시험 알림이에요. 실제로는 이렇게 옵니다.\n${title}`; title = "알림이 잘 와요"; }
  await self.registration.showNotification(title, { body, icon: "/icon-192.png", badge: "/badge.png", tag: kind, lang: "ko", data: "/?go=list" });
})()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))[0];
    if (open) { await open.focus(); open.postMessage("list"); } else await self.clients.openWindow(e.notification.data || "/");
  })());
});
