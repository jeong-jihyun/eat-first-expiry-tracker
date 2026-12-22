"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useState } from "react";
import { access, answer, importSales, mailNotice, makerRefund, publish, savePrices, sendNotice, setSponsor, type State } from "@/app/admin/actions";
import { Field } from "./fields";

const TABS = [["/admin", "현황"], ["/admin/versions", "버전"], ["/admin/sales", "판매"], ["/admin/support", "문의"], ["/admin/buyers", "구매자"], ["/admin/notices", "소식"]];
export function AdminTabs() {
  const p = usePathname();
  return <nav className="tabs" aria-label="관리 메뉴">{TABS.map(([h, l]) => <Link key={h} href={h} aria-current={p === h || (h !== "/admin" && p.startsWith(`${h}/`)) ? "page" : undefined}>{l}</Link>)}</nav>;
}
const Said = ({ s }: { s: State }) => (s.message ? <p className={s.ok ? "said" : "ferr"} role="status">{s.message}</p> : null);
export function PublishForm({ version, changes, sponsors }: { version: string; changes: string; sponsors: number }) {
  const [s, run, busy] = useActionState(publish, {} as State);
  return <form action={run} className="pform"><input type="hidden" name="version" value={version} /><Field name="changes" label="변경 기록" area rows={6} value={s.values?.changes ?? changes} error={s.errors?.changes} hint="구매자에게 그대로 보입니다" />
    <fieldset className="seg radios"><legend>먼저 받을 사람</legend><label><input type="radio" name="days" value="0" defaultChecked />모두 바로</label><label><input type="radio" name="days" value="7" />후원자 먼저 7일</label></fieldset>
    <p className="hint">후원자는 지금 {sponsors}명입니다.</p><button className="btn" disabled={busy}>{busy ? "올리는 중" : `${version} 판매 시작하기`}</button><Said s={s} /></form>;
}
export function AnswerForm({ id, value, reproduced, bug }: { id: string; value: string; reproduced: string; bug: boolean }) {
  const [s, run, busy] = useActionState(answer, {} as State);
  return <form action={run} className="pform"><input type="hidden" name="id" value={id} />{bug && <fieldset className="seg radios"><legend>같은 문제가 다시 생기나요?</legend>{[["yes", "생김"], ["no", "안 생김"], ["unknown", "확인 전"]].map(([k, l]) => <label key={k}><input type="radio" name="reproduced" value={k} defaultChecked={(s.values?.reproduced || reproduced) === k} />{l}</label>)}</fieldset>}
    <Field name="answer" label="답변" area rows={4} value={s.values?.answer ?? value} error={s.errors?.answer} /><button className="btn" disabled={busy}>{busy ? "저장하는 중" : value ? "답변 고치기" : "답변하기"}</button><Said s={s} /></form>;
}
export function PriceForm({ solo, team }: { solo: number; team: number }) {
  const [s, run, busy] = useActionState(savePrices, {} as State);
  return <form action={run} className="pform" noValidate><div className="pair-fields"><Field name="solo" label="개인 (원)" inputMode="numeric" value={s.values?.solo ?? String(solo)} error={s.errors?.solo} /><Field name="team" label="팀 (원)" inputMode="numeric" value={s.values?.team ?? String(team)} error={s.errors?.team} /></div><button className="btn" disabled={busy}>{busy ? "저장하는 중" : "가격 저장하기"}</button><Said s={s} /></form>;
}
export function ImportForm() {
  const [s, run, busy] = useActionState(importSales, {} as State), [name, setName] = useState("");
  return <form action={run} className="stack"><label className="file"><input type="file" name="file" accept=".csv,text/csv" onChange={(e) => setName(e.target.files?.[0]?.name ?? "")} /><b>{name || "CSV 파일 고르기"}</b><span>Gumroad에서 내보낸 판매 파일</span></label><button className="btn" disabled={busy || !name}>{busy ? "가져오는 중" : "가져오기"}</button><Said s={s} /></form>;
}
const Act = ({ action, label, fields, danger, ask }: { action: (s: State, f: FormData) => Promise<State>; label: string; fields: Record<string, string>; danger?: boolean; ask?: string }) => {
  const [s, run, busy] = useActionState(action, {} as State);
  return <form action={run} className="act" onSubmit={(e) => { if (ask && !confirm(ask)) e.preventDefault(); }}>{Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<button className={`btn small ${danger ? "danger" : "ghost"}`} disabled={busy}>{busy ? "처리 중" : label}</button><Said s={s} /></form>;
};
export const RefundButton = ({ id, again }: { id: string; again?: boolean }) => <Act action={makerRefund} label={again ? "환불 다시 확인" : "환불하기"} fields={{ id }} danger ask="전액 환불할까요? 되돌릴 수 없습니다." />;
export const AccessButton = ({ id, act, hand }: { id: string; act: "invite" | "revoke"; hand?: boolean }) => <Act action={access} label={act === "invite" ? (hand ? "초대했음으로 표시" : "초대하기") : hand ? "내보냈음으로 표시" : "내보내기"} fields={{ id, act, hand: hand ? "1" : "" }} danger={act === "revoke" && !hand} />;
export const SponsorButton = ({ id, on }: { id: string; on: boolean }) => <Act action={setSponsor} label={on ? "후원자 해제" : "후원자로 표시"} fields={{ id, on: on ? "" : "1" }} />;
export const MailButton = ({ id, left }: { id: string; left: number }) => <Act action={mailNotice} label={`메일 보내기 (${left}명)`} fields={{ id }} ask={`${left}명에게 메일을 보낼까요? 한 번에 10명씩 보냅니다.`} />;
export function NoticeForm({ count, version }: { count: Record<string, number>; version: string }) {
  const [s, run, busy] = useActionState(sendNotice, {} as State), v = s.values ?? {}, e = s.errors ?? {}, [sec, setSec] = useState(false), [to, setTo] = useState("buyers");
  return <form action={run} className="pform" noValidate key={s.ok ? s.message : "f"}><label className="agree"><input type="checkbox" name="security" value="1" checked={sec} onChange={(x) => setSec(x.target.checked)} /><span>보안 업데이트입니다. 구매자 전체에게 맨 위로 보입니다</span></label>
    {!sec && <fieldset className="seg radios"><legend>받는 사람</legend>{[["buyers", "구매자"], ["sponsors", "후원자"], ["waiting", "출시 알림"]].map(([k, l]) => <label key={k}><input type="radio" name="audience" value={k} checked={to === k} onChange={() => setTo(k)} />{l} {count[k]}</label>)}</fieldset>}
    <Field name="title" label="제목" value={v.title} error={e.title} /><Field name="body" label="내용" area value={v.body} error={e.body} /><Field name="version" label="버전" value={v.version ?? version} error={e.version} hint="버전과 상관없는 소식이면 비워 두세요" /><button className="btn" disabled={busy}>{busy ? "올리는 중" : "소식 올리기"}</button><Said s={s} /></form>;
}
