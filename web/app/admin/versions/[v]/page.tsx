import Link from "next/link";
import { notFound } from "next/navigation";
import { PublishForm } from "@/components/admin";
import { blockers, judge, minute, STATUS_NAME } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { KIT_REPO } from "@/lib/server/github";
import { requireMaker } from "@/lib/server/guard";
import { recipients } from "@/lib/server/notices";
import { versions } from "@/lib/server/shop";
const LIC = { ok: "사용 가능", review: "조건 확인", restricted: "재판매 불가" };
export default async function VersionPage({ params }: { params: Promise<{ v: string }> }) {
  await requireMaker();
  const { v: name } = await params, d = await db(), all = await versions(d), v = all.find((x) => x.version === name);
  if (!v) notFound();
  const r = v.result, why = blockers(r), sponsors = (await recipients(d, "sponsors")).length, [file] = await d.list<{ name: string; size: number; sha256: string }>("flk_files", { eq: { version: name }, limit: 1 }, "name,size,sha256");
  const lic = [...r.licenses.list].sort((a, b) => ["restricted", "review", "ok"].indexOf(a.result) - ["restricted", "review", "ok"].indexOf(b.result) || a.name.localeCompare(b.name));
  return <><Link href="/admin/versions" className="back">버전</Link><div className="title-row"><h1 className="solo-title">{v.version}</h1><em className={`state ${v.status === "blocked" ? "s-실패" : v.status === "selling" ? "s-통과" : ""}`}>{STATUS_NAME[v.status]}</em></div>
    <div className="two"><div className="flow">
      <section className="box"><h2>검사 결과</h2><ul className="checks flat">{judge(r).map((c) => <li key={c.name}><div><b>{c.name}</b><span>{c.text}</span></div><span className={`state s-${c.state}`}>{c.state}</span></li>)}</ul><p className="hint">{minute(v.checked_at)}, Node.js {r.node}, <a href={`https://github.com/${KIT_REPO}/commit/${v.commit_sha}`} target="_blank" rel="noreferrer">커밋 {v.commit_sha.slice(0, 7)}</a></p></section>
      <section className="box"><h2>자세히 보기</h2><div className="folds">
        <details open={r.secrets.list.length > 0}><summary><b>비밀값 검사</b><em className="num">{r.secrets.list.length}건</em></summary>{r.secrets.list.length ? <><ul className="log">{r.secrets.list.map((s, i) => <li key={i}><b>{s.kind}</b><span className="mono">{s.file}:{s.line}</span></li>)}</ul><p>값을 지우고 환경변수로 옮긴 뒤, 새어 나간 키는 새로 발급받으세요.</p></> : <p>찾은 것이 없습니다. 모양으로 찾기 때문에 놓칠 수 있으니 판매 전에 한 번 더 확인하세요.</p>}</details>
        <details><summary><b>오픈소스 라이선스</b><em className="num">{lic.length}개</em></summary><ul className="lic">{lic.map((l, i) => <li key={i}><span><b>{l.name}</b><small>{l.version}, {l.license}</small></span><small className={l.result === "ok" ? "" : "strong"}>{LIC[l.result]}</small></li>)}</ul></details>
        <details><summary><b>설치와 첫 실행</b><em className="num">{r.firstRun?.ok ? `${r.firstRun.seconds}초` : "확인 못 함"}</em></summary>{r.firstRun ? <><p>아무것도 설치하지 않은 새 컴퓨터에서 압축을 풀고 화면이 뜰 때까지 잰 시간입니다.</p><ul className="log">{r.firstRun.commands.map((c) => <li key={c}><span className="mono">{c}</span></li>)}</ul></> : <p>첫 실행을 재지 못했습니다.</p>}</details></div></section>
      {(v.breaking || v.upgrade) && <section className="box"><h2>옮기는 법</h2>{v.breaking && <><h3>그대로 바꾸면 깨지는 것</h3><p className="pre">{v.breaking}</p></>}{v.upgrade && <p className="pre">{v.upgrade}</p>}</section>}</div>
      <section className="box"><h2>판매 파일</h2>
        {v.status === "blocked" ? <><p><b>아래를 고칠 때까지 판매할 수 없습니다.</b></p><ul className="plain">{(why.length ? why : ["판매 파일이 없습니다"]).map((x) => <li key={x}>{x}</li>)}</ul><button className="btn" disabled>판매 시작하기</button></>
          : <><dl className="pairs"><div><dt>파일</dt><dd className="mono tiny">{file?.name ?? "없음"}</dd></div>{file && <div><dt>크기</dt><dd>{Math.max(1, Math.round(file.size / 1024))}KB</dd></div>}{v.released_at && <div><dt>판매 시작</dt><dd>{minute(v.released_at)}</dd></div>}{v.public_at && Date.parse(v.public_at) > Date.now() && <div><dt>모두에게 공개</dt><dd>{minute(v.public_at)}</dd></div>}</dl>
            {v.status === "ready" ? <PublishForm version={v.version} changes={v.changes} sponsors={sponsors} /> : <><h3>변경 기록</h3><p className="pre">{v.changes}</p></>}</>}</section></div></>;
}
