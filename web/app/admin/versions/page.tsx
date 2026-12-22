import Link from "next/link";
import { day, STATUS_NAME } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { KIT_REPO } from "@/lib/server/github";
import { requireMaker } from "@/lib/server/guard";
import { versions } from "@/lib/server/shop";
const TONE = { blocked: "s-실패", ready: "", selling: "s-통과", old: "s-경고" };
export default async function Versions() {
  await requireMaker();
  const all = await versions(await db());
  return <><h1 className="solo-title">버전</h1><section className="box">{all.length ? <ul className="rows">{all.map((v) => <li key={v.version}><Link href={`/admin/versions/${v.version}`}><span><b>{v.version}</b><small>{(v.changes.split("\n").find((l) => l.trim()) ?? "변경 기록 없음").replace(/^[-*]\s*/, "")}</small><small>{day(v.released_at ?? v.checked_at)} {v.released_at ? "판매 시작" : "검사"}</small></span><em className={`state ${TONE[v.status]}`}>{STATUS_NAME[v.status]}</em></Link></li>)}</ul> : <><p><b>첫 후보 버전을 만들어 보세요.</b></p><p>키트 저장소의 main에 코드를 올리면 자동으로 검사하고 결과가 여기에 옵니다.</p></>}</section>
    <p className="hint">검사는 <a href={`https://github.com/${KIT_REPO}/actions`} target="_blank" rel="noreferrer">키트 저장소의 Actions</a>에서 돕니다. 새 버전을 만들려면 package.json의 버전과 CHANGELOG.md를 고쳐 올리세요.</p></>;
}
