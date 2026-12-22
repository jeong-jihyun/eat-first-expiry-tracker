import { CHECKED_AT, CHECKS, KIT_VERSION } from "@/lib/kit";
import { day, judge } from "@/lib/rules";
import { db, dbReady } from "@/lib/server/db";
import { versions } from "@/lib/server/shop";
/** 판매 중인 버전의 실제 검사 결과. 아직 판매 중인 버전이 없으면 마지막으로 직접 돌린 결과를 보여 준다. */
export async function Checks() {
  const v = dbReady() ? (await db().then(versions).catch((e) => { console.error("검사 결과 읽기 실패", (e as Error).message); return []; })).find((x) => x.status === "selling") : undefined;
  const list = v ? judge(v.result) : CHECKS.map((c) => ({ ...c, text: c.rule }));
  return (
    <div><ul className="checks">
      {list.map((c) => <li key={c.name}><div><b>{c.name}</b><span>{c.text}</span></div><span className={`state s-${c.state}`}>{c.state}</span></li>)}
    </ul><p className="hint checked">{v ? `${v.version} 버전, ${day(v.checked_at)} 검사` : `${KIT_VERSION} 버전, ${CHECKED_AT} 검사`}</p></div>
  );
}
