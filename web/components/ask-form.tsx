"use client";
import { useActionState } from "react";
import { ask, type AskState } from "@/app/support/actions";
import { Field } from "./fields";
export function AskForm({ version }: { version: string }) {
  const [s, run, busy] = useActionState<AskState, FormData>(ask, {}), v = s.values ?? {}, e = s.errors ?? {};
  return <form action={run} className="pform" noValidate key={s.done ? "done" : JSON.stringify(v)}>
    <fieldset className="seg radios"><legend className="sr">종류</legend>{[["question", "사용 문의"], ["bug", "버그 신고"]].map(([k, l]) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={(v.kind || "question") === k} />{l}</label>)}</fieldset>
    <Field name="title" label="제목" value={v.title} error={e.title} />
    <Field name="body" label="내용" area value={v.body} error={e.body} hint="버그라면 무엇을 눌렀을 때 어떻게 됐는지 적어 주세요. 키와 비밀번호는 적지 마세요" />
    <Field name="version" label="키트 버전" value={v.version ?? version} error={e.version} hint="모르면 비워 두세요" />
    <button className="btn" disabled={busy}>{busy ? "보내는 중" : "문의 남기기"}</button>{e.form && <p className="ferr" role="alert">{e.form}</p>}{s.done && <p className="hint" role="status">문의를 남겼습니다. 답은 이 화면에서 볼 수 있습니다.</p>}</form>;
}
