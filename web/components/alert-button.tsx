"use client";
import { useEffect, useState } from "react";
import { setAlert } from "@/app/me/actions";
export function AlertButton({ kitId }: { kitId: string }) {
  const [s, setS] = useState<{ signedIn: boolean; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(false);
  useEffect(() => { fetch("/api/alerts").then((r) => r.json()).then((d) => setS({ signedIn: d.signedIn, on: d.kits.includes(kitId) })).catch(() => setS({ signedIn: false, on: false })); }, [kitId]);
  if (s && !s.signedIn) return <a className="btn" href={`/me?next=${encodeURIComponent(`/kits/${kitId}`)}`}>로그인하고 출시 알림 신청</a>;
  async function toggle() {
    if (!s) return;
    setBusy(true); setError(false);
    const r = await setAlert(kitId, !s.on).catch(() => ({ ok: false }));
    if (r.ok) setS({ ...s, on: !s.on }); else setError(true);
    setBusy(false);
  }
  return <div className="alert-box"><button type="button" className={s?.on ? "btn ghost" : "btn"} disabled={!s || busy} aria-pressed={s?.on ?? false} onClick={toggle}>{s?.on ? "출시 알림 취소하기" : "출시 알림 신청하기"}</button>
    <p className="hint" role="status">{error ? "저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요." : s?.on ? <>신청했습니다. 판매를 시작하면 <a href="/me">마이</a>에 적은 이메일로 알려 드립니다.</> : ""}</p></div>;
}
