"use client";
import { useEffect, useState } from "react";
import { disable, enable, state, sync, type State } from "@/lib/push-client";
import type { Box } from "@/lib/store";

const HOW: Partial<Record<State, string[]>> = {
  ios: ["아이폰은 홈 화면에 추가해야 알림이 와요.", "사파리 아래쪽의 공유 버튼을 누르고 '홈 화면에 추가'를 고르세요.", "홈 화면에 생긴 '먼저 먹자'로 열어 이 화면에서 알림을 켜세요."],
  inapp: ["지금 화면은 다른 앱 안에서 열려 있어 알림을 켤 수 없어요.", "크롬이나 삼성 인터넷에서 eat-first-app.vercel.app 을 열어 주세요. 여기서 넣은 음식은 아래 '기록 복사하기'로 옮길 수 있어요."],
  none: ["지금 쓰는 인터넷 앱은 알림을 받을 수 없어요. 크롬이나 삼성 인터넷에서 열어 주세요."],
  denied: ["이 앱의 알림이 막혀 있어요.", "주소창 왼쪽 단추를 누르고 '권한'에서 '알림'을 허용으로 바꾼 뒤 이 화면을 다시 열어 주세요."],
};
export default function Alarm({ box, say }: { box: Box; say: (t: string) => void }) {
  const [now, setNow] = useState<State | null>(null), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const look = () => state().then(setNow, () => setNow("none"));
  useEffect(() => { look(); const back = () => { if (!document.hidden) look(); }; document.addEventListener("visibilitychange", back); return () => document.removeEventListener("visibilitychange", back); }, []);
  const run = async (what: string, job: () => Promise<void>, done: string) => { setBusy(what); setErr(""); try { await job(); say(done); } catch (e) { setErr(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : "켜지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요."); } setBusy(""); look(); };
  if (!now) return <div className="soft wait" aria-busy="true" />;
  return (<>
    {HOW[now] && <div className="how">{HOW[now].map((t) => <p key={t}>{t}</p>)}</div>}
    {now === "off" && <button className="go" disabled={!!busy} onClick={() => run("on", () => enable(box), "알림을 켰어요. 시험 알림도 보내 보세요")}>{busy ? "켜는 중" : "알림 켜기"}</button>}
    {now === "on" && <><p className="lit">알림이 켜져 있어요</p>{!box.remind.length && <p className="late">알림 시점을 하나도 고르지 않아 알림이 오지 않아요.</p>}
      <div className="two"><button className="soft" disabled={!!busy} onClick={() => run("test", () => sync(box, true), "시험 알림을 보냈어요. 곧 도착합니다")}>{busy === "test" ? "보내는 중" : "시험 알림 보내기"}</button><button className="soft" disabled={!!busy} onClick={() => run("off", disable, "알림을 껐어요")}>알림 끄기</button></div></>}
    {err && <p className="late" role="alert">{err}</p>}
    <p className="sub">아침 8시에서 9시 사이에 하루 한 번 보내요. 서버에는 알림 보낼 날짜만 맡기고, 음식 이름은 이 폰에만 있어요.</p>
  </>);
}
