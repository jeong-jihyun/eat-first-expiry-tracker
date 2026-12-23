// 알림 신호를 받으면 이 폰에 있는 기록을 읽어 글을 적는다. 음식 이름은 서버를 거치지 않는다.
const DAY = 864e5;
const toDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const readBox = () => new Promise((ok) => {
  const r = indexedDB.open("eat-first", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("box");
  r.onerror = () => ok(null);
  r.onsuccess = () => { try { const g = r.result.transaction("box").objectStore("box").get("now"); g.onsuccess = () => { ok(g.result ?? null); r.result.close(); }; g.onerror = () => ok(null); } catch { ok(null); } };
});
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
  let [title, body] = words(await readBox());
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
