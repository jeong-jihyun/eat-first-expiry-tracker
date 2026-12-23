"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { iso, monthDay, today } from "@/lib/dates";
import { mirror, sync } from "@/lib/push-client";
import { empty, KEY, read, sample, type Box, type Food } from "@/lib/store";
import Form, { type Input } from "./Form";
import Home from "./Home";
import List from "./List";
import Log from "./Log";
import Settings from "./Settings";
import Sheet from "./Sheet";
import { Ic } from "./ui";

type View = "home" | "list" | "add" | "log" | "set";
type Place = { view: View; edit?: number; open?: number };
const MENU = [["home", "home", "홈"], ["list", "fridge", "냉장고"], ["log", "log", "기록"], ["set", "set", "설정"]] as const;

export default function App() {
  const [box, put] = useState<Box | null>(null), [at, setAt] = useState<Place>({ view: "home" }), [tab, setTab] = useState("전체");
  const [toast, setToast] = useState<{ text: string; undo?: number } | null>(null), [trouble, setTrouble] = useState(""), timer = useRef(0), [, tick] = useState(0);

  useEffect(() => {
    const load = () => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(KEY); } catch { setTrouble("이 화면에서는 저장할 수 없어요. 비공개 창이면 일반 창에서 열어 주세요."); }
      const got = raw ? read(raw) : null;
      if (raw && !got) { try { localStorage.setItem(`${KEY}:broken`, raw); } catch {} } // 못 읽는 기록도 지우지 않는다
      put(got ?? empty());
    };
    load();
    const other = (e: StorageEvent) => { if (e.key === KEY) load(); };
    const back = (e: PopStateEvent) => { setAt(e.state?.eat ?? { view: "home" }); setToast(null); };
    const wake = () => { if (!document.hidden) tick((n) => n + 1); }; // 자정이 지난 뒤 다시 켜면 남은 날을 새로 센다
    // 알림을 눌러 들어오면 냉장고부터 보여 준다
    const start: Place = new URLSearchParams(location.search).get("go") === "list" ? { view: "list" } : { view: "home" };
    history.replaceState({ eat: start }, "", "/"); setAt(start);
    const tapped = (e: MessageEvent) => { if (e.data === "list") { history.pushState({ eat: { view: "list" } }, ""); setAt({ view: "list" }); setTab("전체"); } };
    navigator.serviceWorker?.addEventListener("message", tapped);
    addEventListener("storage", other); addEventListener("popstate", back); document.addEventListener("visibilitychange", wake);
    return () => { navigator.serviceWorker?.removeEventListener("message", tapped); removeEventListener("storage", other); removeEventListener("popstate", back); document.removeEventListener("visibilitychange", wake); };
  }, []);

  // 음식이 바뀌면 알림도 맞춘다. 잠깐 모았다가 보내고, 화면을 닫을 때는 바로 보낸다
  useEffect(() => {
    if (!box) return;
    mirror(box);
    const send = () => { clearTimeout(t); sync(box).catch(() => {}); }, t = window.setTimeout(send, 1200), hide = () => { if (document.hidden) send(); };
    document.addEventListener("visibilitychange", hide);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", hide); };
  }, [box]);

  const save = (b: Box) => {
    put(b);
    try { localStorage.setItem(KEY, JSON.stringify(b)); setTrouble(""); void navigator.storage?.persist?.().catch(() => {}); } catch { setTrouble("폰에 저장하지 못했어요. 저장 공간을 확인해 주세요."); }
  };
  const go = (p: Place, replace = false) => { history[replace ? "replaceState" : "pushState"]({ eat: p }, ""); setAt(p); setToast(null); if (p.view !== at.view) scrollTo(0, 0); };
  const say = useCallback((text: string, undo?: number) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = window.setTimeout(() => setToast(null), 5000); }, []);

  if (!box) return <main className="blank" aria-busy="true" />;
  const opened = box.foods.find((f) => f.id === at.open), old = box.foods.find((f) => f.id === at.edit);
  const open = (id: number) => go({ view: at.view, open: id });
  const undo = (id: number) => {
    const d = box.done.find((x) => x.id === id); if (!d) return;
    const { result, on, ...f } = d; save({ ...box, foods: [...box.foods, f], done: box.done.filter((x) => x.id !== id) }); say(`${f.name}, 냉장고로 되돌렸어요`);
  };
  const store = (x: Input) => {
    save(old ? { ...box, foods: box.foods.map((f) => (f.id === old.id ? { ...f, ...x } : f)) } : { ...box, next: box.next + 1, foods: [...box.foods, { id: box.next, ...x, opened: null, within: null }] });
    setTab("전체"); go({ view: "list" }, true); say(`${x.name}, ${monthDay(x.date)}까지로 ${old ? "고쳤어요" : "넣었어요"}`);
  };
  const finish = (f: Food, result: "eat" | "toss") => {
    save({ ...box, foods: box.foods.filter((x) => x.id !== f.id), done: [...box.done, { ...f, result, on: iso(today()) }] });
    go({ view: at.view }, true); say(`${f.name}, ${result === "eat" ? "먹었어요" : "버렸어요"}`, f.id);
  };
  const add = () => go({ view: "add" });
  return (<>
    <main className={at.view === "add" ? "" : "tabbed"}>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {at.view === "home" && <Home box={box} onOpen={open} onAdd={add} onSample={() => { save(sample()); say("예시 음식을 넣었어요. 설정에서 지울 수 있어요"); }} onAlarm={() => go({ view: "set" })} onList={() => { setTab("전체"); go({ view: "list" }); }} />}
      {at.view === "list" && <List box={box} tab={tab} setTab={setTab} onOpen={open} />}
      {at.view === "add" && <Form key={at.edit ?? "new"} old={old} onSave={store} onClose={() => history.back()} />}
      {at.view === "log" && <Log box={box} onUndo={undo} />}
      {at.view === "set" && <Settings box={box} setBox={save} say={say} />}
    </main>
    {at.view === "list" && <button id="plus" onClick={add}><Ic n="plus" />넣기</button>}
    {at.view !== "add" && <nav aria-label="메뉴">{MENU.map(([v, i, t]) => <button key={v} aria-current={at.view === v ? "page" : undefined} onClick={() => { if (at.view !== v) go({ view: v }); else scrollTo(0, 0); }}><Ic n={i} />{t}</button>)}</nav>}
    {opened && <Sheet key={opened.id} f={opened} onClose={() => history.back()} onChange={(f) => save({ ...box, foods: box.foods.map((x) => (x.id === f.id ? f : x)) })} onDone={(r) => finish(opened, r)} onEdit={() => go({ view: "add", edit: opened.id }, true)} />}
    {toast && <div id="toast" role="status"><span>{toast.text}</span>{toast.undo && <button onClick={() => undo(toast.undo!)}>되돌리기</button>}</div>}
  </>);
}
