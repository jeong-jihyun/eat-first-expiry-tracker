import type { Question } from "@/app/support/page";
import { AnswerForm } from "@/components/admin";
import { minute } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { requireMaker } from "@/lib/server/guard";
import type { Member } from "@/lib/server/store";
const RE = { yes: "다시 생김", no: "안 생김", unknown: "확인 전" };
export default async function AdminSupport() {
  await requireMaker();
  const d = await db(), [qs, users] = await Promise.all([d.list<Question>("flk_questions", { order: "created_at", limit: 200 }), d.list<Member>("flk_users")]), who = new Map(users.map((u) => [u.id, u.name])), wait = qs.filter((q) => !q.answer), rest = qs.filter((q) => q.answer);
  const Row = (q: Question) => <details key={q.id}><summary><span><b>{q.title}</b><small>{who.get(q.user_id)}, {minute(q.created_at)}</small><small>{q.kind === "bug" ? `버그, ${RE[q.reproduced]}` : "사용 문의"}{q.version && `, ${q.version} 버전`}</small></span><em className={`state ${q.answer ? "s-통과" : ""}`}>{q.answer ? "답변함" : "대기"}</em></summary><p className="pre">{q.body}</p><AnswerForm id={q.id} value={q.answer ?? ""} reproduced={q.reproduced} bug={q.kind === "bug"} /></details>;
  return <><h1 className="solo-title">문의</h1><div className="flow">{!qs.length && <section className="box"><p>구매자 문의가 오면 여기에 모입니다.</p></section>}{wait.length > 0 && <section className="box"><h2>답을 기다리는 문의 {wait.length}건</h2><div className="folds">{wait.map(Row)}</div></section>}{rest.length > 0 && <section className="box"><h2>답변한 문의</h2><div className="folds">{rest.map(Row)}</div></section>}</div></>;
}
