"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { iso, monthDay, today } from "@/lib/dates";
import { mirror, sync } from "@/lib/push-client";
import { canon, newId, readTicket, stamp, type Ticket } from "@/lib/share-rules";
import { Ended, exchange, keep, KEY as SHARE, load as loadShare, type Share } from "@/lib/share-client";
import { empty, KEY, read, sample, type Box, type Food } from "@/lib/store";
import { putPhoto, sweepPhotos } from "@/lib/photos";
import { Invite } from "./Family";
import Form, { type Input } from "./Form";
import Home from "./Home";
import List from "./List";
import Log from "./Log";
import Settings from "./Settings";
import Sheet from "./Sheet";
import { Ic } from "./ui";

type View = "home" | "list" | "add" | "log" | "set";
type Place = { view: View; edit?: number; open?: number; scan?: boolean };
const MENU = [["home", "home", "홈"], ["list", "fridge", "냉장고"], ["log", "log", "기록"], ["set", "set", "설정"]] as const;

export default function App() {
  const [box, put] = useState<Box | null>(null), [at, setAt] = useState<Place>({ view: "home" }), [tab, setTab] = useState("전체");
  const [toast, setToast] = useState<{ text: string; undo?: number } | null>(null), [trouble, setTrouble] = useState(""), timer = useRef(0), [, tick] = useState(0);
  const [share, putShare] = useState<Share | null>(null), [shareState, setShareState] = useState(""), [ticket, setTicket] = useState<Ticket | null>(null), boxNow = useRef<Box | null>(null), shareNow = useRef<Share | null>(null), busy = useRef(false), again = useRef(false);
  boxNow.current = box;

  useEffect(() => {
    const load = () => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(KEY); } catch { setTrouble("이 화면에서는 저장할 수 없어요. 비공개 창이면 일반 창에서 열어 주세요."); }
      const got = raw ? read(raw) : null;
      if (raw && !got) { try { localStorage.setItem(`${KEY}:broken`, raw); } catch {} } // 못 읽는 기록도 지우지 않는다
      // 옛 주소로 들어오면 새 주소로 보낸다. 옛 주소에 넣어 둔 음식이 있으면 그대로 쓰게 둔다 (기록은 주소마다 따로 저장된다)
      if (!raw && location.hostname === "first-line-kit.vercel.app") return location.replace(`https://eat-first-app.vercel.app/${location.search}${location.hash}`);
      put(got ?? empty()); return got;
    };
    const first = load(); if (first) sweepPhotos(first.foods.map((f) => f.id)).catch(() => {});
    const other = (e: StorageEvent) => {
      if (e.key === KEY) load();
      if (e.key === SHARE) { const s = loadShare(); if (s?.room !== shareNow.current?.room) { shareNow.current = s; putShare(s); setShareState(""); } } // 다른 창에서 함께 쓰기를 켜거나 끈 것
    };
    // 화면이 다 뜬 뒤, 인터넷이 없어도 열리도록 지금 화면을 폰에 담는다
    const pack = window.setTimeout(() => {
      if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage({ keep: performance.getEntriesByType("resource").map((x) => x.name) })).catch(() => {});
    }, 1500);
    const back = (e: PopStateEvent) => { setAt(e.state?.eat ?? { view: "home" }); setToast(null); };
    const wake = () => { if (!document.hidden) tick((n) => n + 1); }; // 자정이 지난 뒤 다시 켜면 남은 날을 새로 센다
    // 알림을 눌러 들어오면 냉장고부터 보여 준다
    const start: Place = new URLSearchParams(location.search).get("go") === "list" ? { view: "list" } : { view: "home" };
    const mine = loadShare(); shareNow.current = mine; putShare(mine);
    const invited = () => { const t = readTicket(location.hash); if (!t) return; history.replaceState(history.state, "", "/"); if (t.room === shareNow.current?.room) say("이미 함께 쓰고 있는 냉장고예요"); else setTicket(t); };
    invited(); addEventListener("hashchange", invited);
    history.replaceState({ ...history.state, eat: start }, "", "/"); setAt(start);
    const tapped = (e: MessageEvent) => { if (e.data === "list") { history.pushState({ ...history.state, eat: { view: "list" } }, ""); setAt({ view: "list" }); setTab("전체"); } };
    navigator.serviceWorker?.addEventListener("message", tapped);
    addEventListener("storage", other); addEventListener("popstate", back); document.addEventListener("visibilitychange", wake);
    return () => { clearTimeout(pack); removeEventListener("hashchange", invited); navigator.serviceWorker?.removeEventListener("message", tapped); removeEventListener("storage", other); removeEventListener("popstate", back); document.removeEventListener("visibilitychange", wake); };
  }, []);

  // 새 버전이 나왔으면 저절로 새로 연다. 음식을 적거나 보고 있는 동안에는 하지 않는다
  const calm = at.view !== "add" && at.view !== "set" && !at.open && !ticket, still = useRef(calm); still.current = calm;
  useEffect(() => {
    const mine = process.env.NEXT_PUBLIC_BUILD; if (!mine || !calm) return;
    const check = async () => {
      if (document.hidden || !navigator.onLine) return;
      try {
        const now = (await (await fetch("/api/version", { cache: "no-store" })).text()).trim(), k = `eat-first:new:${now}`, n = Number(sessionStorage.getItem(k) ?? 0);
        if (/^[0-9a-f]{40}$/.test(now) && now !== mine && n < 3 && still.current && !document.querySelector("dialog[open]")) { sessionStorage.setItem(k, String(n + 1)); location.reload(); }
      } catch {}
    };
    check(); document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [calm]);

  // 음식이 바뀌면 알림도 맞춘다. 잠깐 모았다가 보내고, 화면을 닫을 때는 바로 보낸다
  useEffect(() => {
    if (!box) return;
    mirror(box);
    const send = () => { clearTimeout(t); sync(box).catch(() => {}); }, t = window.setTimeout(send, 1200), hide = () => { if (document.hidden) send(); };
    document.addEventListener("visibilitychange", hide);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", hide); };
  }, [box]);

  // 가족 냉장고와 맞추기: 바뀌면 곧바로, 보고 있는 동안에는 25초마다
  const meet = useCallback(async () => {
    if (!shareNow.current || !boxNow.current) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true; const room = shareNow.current.room;
    try {
      const s = await exchange(shareNow.current, () => boxNow.current!, (b) => { if (shareNow.current?.room === room && canon(stamp(b, {}, 1)) !== canon(stamp(boxNow.current!, {}, 1))) save(b); });
      if (shareNow.current?.room === room) { shareNow.current = s; keep(s); setShareState(`${new Date().toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}에 맞췄어요. 가족이 바꾸면 저절로 바뀝니다.`); }
    } catch (e) {
      if (shareNow.current?.room !== room) {}
      else if (e instanceof Ended) { adopt(null); say("가족이 함께 쓰기를 끝냈어요. 목록은 이 폰에 남아 있어요"); }
      else setShareState("지금은 맞추지 못했어요. 인터넷이 되면 저절로 맞춥니다.");
    }
    busy.current = false; if (again.current) { again.current = false; meet(); }
  }, []);
  const adopt = (s: Share | null, b?: Box) => { shareNow.current = s; keep(s); putShare(s); setShareState(""); if (b) save(b); };
  useEffect(() => {
    if (!share) return;
    const see = () => { if (!document.hidden) meet(); }, t = window.setInterval(see, 25000);
    see(); document.addEventListener("visibilitychange", see); addEventListener("online", see);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", see); removeEventListener("online", see); };
  }, [share, meet]);
  useEffect(() => {
    const s = shareNow.current; if (!box || !s) return;
    shareNow.current = { ...s, recs: stamp(box, s.recs) }; keep(shareNow.current); // 바꾼 때를 바로 적어 둔다
    const t = window.setTimeout(meet, 700); return () => clearTimeout(t);
  }, [box, meet]);

  const save = (b: Box) => {
    boxNow.current = b; put(b);
    try { localStorage.setItem(KEY, JSON.stringify(b)); setTrouble(""); void navigator.storage?.persist?.().catch(() => {}); } catch { setTrouble("폰에 저장하지 못했어요. 저장 공간을 확인해 주세요."); }
  };
  const go = (p: Place, replace = false) => { history[replace ? "replaceState" : "pushState"]({ ...history.state, eat: p }, "") /* Next 가 넣어 둔 표시를 지우면 뒤로 갈 때 앱이 새로 열린다 */; setAt(p); setToast(null); if (p.view !== at.view) scrollTo(0, 0); };
  const say = useCallback((text: string, undo?: number) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = window.setTimeout(() => setToast(null), 5000); }, []);

  if (!box) return <main className="blank" aria-busy="true" />;
  const opened = box.foods.find((f) => f.id === at.open), old = box.foods.find((f) => f.id === at.edit);
  const open = (id: number) => go({ view: at.view, open: id });
  const undo = (id: number) => {
    const d = box.done.find((x) => x.id === id); if (!d) return;
    const { result, on, ...f } = d; save({ ...box, foods: [...box.foods, f], done: box.done.filter((x) => x.id !== id) }); say(`${f.name}, 냉장고로 되돌렸어요`);
  };
  const store = (x: Input) => {
    const { code, photo, ...food } = x, id = old?.id ?? newId();
    save(old ? { ...box, foods: box.foods.map((f) => (f.id === old.id ? { ...f, ...food } : f)) } : { ...box, foods: [...box.foods, { id, ...food, opened: null, within: null }], codes: code ? { ...box.codes, [code]: food.name } : box.codes });
    setTab("전체"); go({ view: "list" }, true); say(`${x.name}, ${monthDay(x.date)}까지로 ${old ? "고쳤어요" : "넣었어요"}`);
    if (photo !== undefined) putPhoto(id, photo).catch(() => say("음식은 넣었는데 사진은 저장하지 못했어요. 폰의 저장 공간을 확인해 주세요."));
  };
  const finish = (f: Food, result: "eat" | "toss") => {
    save({ ...box, foods: box.foods.filter((x) => x.id !== f.id), done: [...box.done, { ...f, result, on: iso(today()) }] });
    go({ view: at.view }, true); say(`${f.name}, ${result === "eat" ? "먹었어요" : "버렸어요"}`, f.id);
  };
  const add = () => go({ view: "add" });
  return (<>
    <main className={at.view === "add" ? "" : "tabbed"}>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {at.view === "home" && <Home box={box} shared={!!share} onOpen={open} onAdd={add} onSample={() => { save(sample()); say("예시 음식을 넣었어요. 설정에서 지울 수 있어요"); }} onAlarm={() => go({ view: "set" })} onList={() => { setTab("전체"); go({ view: "list" }); }} />}
      {at.view === "list" && <List box={box} tab={tab} setTab={setTab} onOpen={open} />}
      {at.view === "add" && <Form key={at.edit ?? "new"} old={old} codes={box.codes} scan={!!at.scan} onScan={() => go({ ...at, scan: true })} onSave={store} onClose={() => history.back()} />}
      {at.view === "log" && <Log box={box} onUndo={undo} />}
      {at.view === "set" && <Settings box={box} setBox={save} say={say} share={share} shareState={shareState} setShare={adopt} onTicket={setTicket} />}
    </main>
    {at.view === "list" && <button id="plus" aria-label="음식 넣기" onClick={add}><Ic n="plus" /></button>}
    {at.view !== "add" && <nav aria-label="메뉴">{MENU.map(([v, i, t]) => <button key={v} aria-current={at.view === v ? "page" : undefined} onClick={() => { if (at.view !== v) go({ view: v }); else scrollTo(0, 0); }}><Ic n={i} />{t}</button>)}</nav>}
    {opened && <Sheet key={opened.id} f={opened} onClose={() => history.back()} onChange={(f) => save({ ...box, foods: box.foods.map((x) => (x.id === f.id ? f : x)) })} onDone={(r) => finish(opened, r)} onEdit={() => go({ view: "add", edit: opened.id }, true)} />}
    {ticket && <Invite ticket={ticket} box={box} now={share} setShare={adopt} onClose={() => setTicket(null)} say={say} />}
    {toast && <div id="toast" role="status"><span>{toast.text}</span>{toast.undo && <button onClick={() => undo(toast.undo!)}>되돌리기</button>}</div>}
  </>);
}
