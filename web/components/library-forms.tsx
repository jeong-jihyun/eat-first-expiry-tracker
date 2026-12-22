"use client";
import { useActionState, useState } from "react";
import { refundMine } from "@/app/library/actions";
export function RefundForm({ order, again }: { order: string; again?: boolean }) {
  const [s, run, busy] = useActionState(refundMine, {} as { message?: string; ok?: boolean });
  const form = <form action={run} className="stack"><input type="hidden" name="order" value={order} /><button className="btn danger" disabled={busy}>{busy ? "환불하는 중" : again ? "환불 결과 다시 확인하기" : "환불하기"}</button>{s.message && <p className={s.ok ? "hint" : "ferr"} role="status">{s.message}</p>}</form>;
  return again ? form : <details className="leave"><summary>환불하기</summary><p className="hint">전액 환불합니다. 환불하면 이 키트를 내려받을 수 없습니다.</p>{form}</details>;
}
export function DownloadForm({ order, version, first, ghost }: { order: string; version: string; first: boolean; ghost?: boolean }) {
  const [agree, setAgree] = useState(false), [sent, setSent] = useState(false);
  return <form action="/api/download" method="post" className="stack" onSubmit={() => { setSent(true); setTimeout(() => { if (first) location.reload(); else setSent(false); }, 4000); }}><input type="hidden" name="order" value={order} /><input type="hidden" name="version" value={version} />
    {first && <label className="agree"><input type="checkbox" name="agree" value="1" required checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>내려받으면 직접 환불할 수 없습니다. 확인했습니다</span></label>}
    <button className={ghost ? "btn ghost" : "btn"} disabled={(first && !agree) || sent}>{sent ? "내려받는 중" : `${version} 버전 내려받기`}</button></form>;
}
export function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <div className="copy"><code>{text}</code><button type="button" onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}>{done ? "복사함" : "복사"}</button></div>;
}
