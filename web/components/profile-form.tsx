"use client";
import { useActionState } from "react";
import { leave, saveProfile, type ProfileState } from "@/app/me/actions";
import type { ProfileInput } from "@/lib/core";
const FIELDS: { k: keyof ProfileInput; label: string; hint?: string; type?: string; ac?: string }[] = [
  { k: "name", label: "이름", ac: "name" },
  { k: "email", label: "알림 받을 이메일", type: "email", ac: "email", hint: "출시와 업데이트 소식을 이 주소로 보냅니다" },
  { k: "github", label: "GitHub 아이디", hint: "비워 두어도 됩니다. 저장소에 초대할 때만 씁니다" },
];
export function ProfileForm({ initial }: { initial: ProfileInput }) {
  const [s, run, busy] = useActionState<ProfileState, FormData>(saveProfile, {});
  return <form action={run} className="pform" noValidate>{FIELDS.map((f) => <div key={f.k} className="pfield"><label htmlFor={f.k}>{f.label}</label>
    <input id={f.k} name={f.k} type={f.type ?? "text"} autoComplete={f.ac ?? "off"} autoCapitalize="none" key={s.values?.[f.k] ?? initial[f.k]} defaultValue={s.values?.[f.k] ?? initial[f.k]} aria-invalid={s.errors?.[f.k] ? true : undefined} aria-describedby={`${f.k}-h`} />
    <p id={`${f.k}-h`} className={s.errors?.[f.k] ? "ferr" : "hint"}>{s.errors?.[f.k] ?? f.hint}</p></div>)}
    <button className="btn" disabled={busy}>{busy ? "저장하는 중" : "저장하기"}</button><p className="hint" role="status">{s.done && !busy ? "저장했습니다." : ""}</p></form>;
}
export function LeaveForm() {
  const [s, run, busy] = useActionState(leave, {});
  return <details className="leave"><summary>탈퇴하기</summary><form action={run} className="pform"><p>이름, 이메일, GitHub 아이디, 로그인 연결, 알림 신청, 문의가 모두 지워집니다. 구매한 키트도 더 받을 수 없고, 주문 기록은 이름 없이 남습니다. 되돌릴 수 없습니다.</p>
    <div className="pfield"><label htmlFor="confirm">확인을 위해 &apos;탈퇴&apos;라고 입력해 주세요</label><input id="confirm" name="confirm" autoComplete="off" />{s.error && <p className="ferr" role="alert">{s.error}</p>}</div><button className="btn danger" disabled={busy}>모두 지우고 탈퇴하기</button></form></details>;
}
