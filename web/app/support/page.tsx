import type { Metadata } from "next";
import Link from "next/link";
import { AskForm } from "@/components/ask-form";
import { day } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { currentMember } from "@/lib/server/session";
export const metadata: Metadata = { title: "문의" };
export type Question = { id: string; user_id: string; kind: "question" | "bug"; version: string; title: string; body: string; reproduced: "unknown" | "yes" | "no"; answer: string | null; created_at: string; answered_at: string | null };
const FAQ = [
  ["npm install에서 멈추거나 오류가 납니다", "node -v로 버전을 확인하세요. 22.18보다 낮으면 nodejs.org에서 최신 LTS를 설치한 뒤 터미널을 새로 열고 다시 해 보세요."],
  ["3000번 주소가 이미 쓰이고 있다고 나옵니다", "다른 프로그램이 3000번을 쓰고 있습니다. npm run demo -- -p 3001로 켠 뒤 http://localhost:3001 을 여세요."],
  ["화면에 빠진 환경변수 이름이 나옵니다", ".env.example을 .env.local로 복사하고, 화면에 나온 이름의 값을 채운 뒤 앱을 껐다 켜세요. 키 없이 먼저 보려면 npm run demo를 쓰세요."],
  ["결제를 눌러도 실제 돈이 나가지 않나요?", "처음에는 토스 테스트 키로 시작하므로 나가지 않습니다. 운영 키를 직접 넣어야 실제 결제가 됩니다."],
];
export default async function Support() {
  const m = await currentMember(), mine = m ? await (await db()).list<Question>("flk_questions", { eq: { user_id: m.id }, order: "created_at", limit: 30 }) : [];
  return (
    <div className="wrap page"><div className="title-band"><div><h1>문의</h1><p>자주 막히는 곳을 먼저 보고, 없으면 남겨 주세요.</p></div></div>
      <div className="two even"><div className="flow"><section className="box"><h2>자주 막히는 곳</h2><div className="folds">{FAQ.map(([q, a]) => <details key={q}><summary><b>{q}</b></summary><p>{a}</p></details>)}</div></section>
        {mine.length > 0 && <section className="box"><h2>내 문의</h2><div className="folds">{mine.map((x) => <details key={x.id}><summary><span><b>{x.title}</b><small>{day(x.created_at)}</small></span><em className={`state ${x.answer ? "s-통과" : ""}`}>{x.answer ? "답변함" : "기다리는 중"}</em></summary><p className="pre">{x.body}</p>{x.answer && <div className="answer"><b>답변</b><p className="pre">{x.answer}</p></div>}</details>)}</div></section>}</div>
        <section className="box"><h2>문의 남기기</h2>{m ? <AskForm version="" /> : <><p>로그인하면 문의를 남기고 답을 볼 수 있습니다.</p><Link className="btn" href="/me?next=/support">로그인하기</Link></>}</section></div>
    </div>
  );
}
