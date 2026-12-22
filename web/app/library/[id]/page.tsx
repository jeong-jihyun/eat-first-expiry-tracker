import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Copy, DownloadForm, RefundForm } from "@/components/library-forms";
import { day, minute, MODE_NAME, refundCheck, TIER_NAME, won } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { currentMember } from "@/lib/server/session";
import { getOrder, versions, visible } from "@/lib/server/shop";
export const metadata: Metadata = { title: "구매한 키트" };
export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; error?: string }> }) {
  const { id } = await params, q = await searchParams, m = await currentMember();
  if (!m) redirect("/library");
  const d = await db(), o = await getOrder(d, id);
  if (!o || o.user_id !== m.id || !o.paid_at) notFound();
  const [latest, ...older] = visible(await versions(d), m), can = refundCheck(o), first = !o.downloaded_at;
  return (
    <div className="wrap page"><Link href="/library" className="back">내 구매</Link>
      {q.new && o.status === "paid" ? <div className="done-band"><img src="/art/purchase-check.webp" width={120} height={90} alt="" /><div><h1>구매했습니다</h1><p>아래에서 키트를 내려받으세요.</p></div></div> : <h1 className="solo-title">Next.js 시작 키트</h1>}
      {q.error && <p className="notice bad" role="alert">{String(q.error).slice(0, 100)}</p>}
      <div className="two">
        <div className="flow">
          {o.status === "paid" && <section className="box"><h2>내려받기</h2>{latest ? <><DownloadForm order={o.id} version={latest.version} first={first} />
            <div className="folds"><details open={!first}><summary><span><b>{latest.version}에서 바뀐 것</b><small>{day(latest.released_at!)}</small></span></summary><p className="pre">{latest.changes}</p>{latest.breaking && <><h3>그대로 바꾸면 깨지는 것</h3><p className="pre">{latest.breaking}</p></>}{latest.upgrade && <><h3>이전 버전에서 옮기는 법</h3><p className="pre">{latest.upgrade}</p></>}</details>
              {older.length > 0 && !first && <details><summary><span><b>지난 버전</b><small>{older.length}개</small></span></summary><div className="flow">{older.map((v) => <DownloadForm key={v.version} order={o.id} version={v.version} first={false} ghost />)}</div></details>}</div></>
            : <p>아직 올라온 버전이 없습니다. 올라오면 여기에서 바로 받을 수 있습니다.</p>}</section>}
          {o.status === "paid" && <section className="box"><h2>설치하기</h2><ol className="steps">
            <li><b>Node.js를 준비합니다</b><p>22.18 이상이 필요합니다. 아래 명령으로 버전을 확인하세요.</p><Copy text="node -v" /></li>
            <li><b>압축을 풀고 폴더로 들어갑니다</b><Copy text="cd first-line-kit" /></li>
            <li><b>설치하고 켭니다</b><p>키를 넣지 않아도 체험 모드로 켜집니다.</p><Copy text="npm install" /><Copy text="npm run demo" /></li>
            <li><b>화면을 엽니다</b><p>브라우저에서 아래 주소를 엽니다.</p><Copy text="http://localhost:3000" /></li>
            <li><b>AI에게 다음 기능을 시킵니다</b><p>폴더를 연 AI 도구에 이렇게 말해 보세요.</p><Copy text="README.md를 읽고, 로그인한 사람만 볼 수 있는 예약 화면을 만들어 줘" /></li></ol>
            <p className="hint">실제 로그인과 결제 키를 연결하는 방법은 키트 안의 README.md에 있습니다. <Link href="/support">자주 막히는 곳 보기</Link></p></section>}
          {o.status === "refunding" && <section className="box"><h2>환불 확인 중</h2><p>환불을 요청했지만 결과를 아직 받지 못했습니다. 다시 눌러도 두 번 환불되지 않습니다.</p><RefundForm order={o.id} again /></section>}
          {o.status === "refunded" && <section className="box"><h2>환불했습니다</h2><p>{day(o.refunded_at!)}에 전액 환불했습니다. 이 주문으로는 더 이상 키트를 받을 수 없습니다.</p></section>}
        </div>
        <section className="box"><h2>구매 정보</h2><dl className="pairs"><div><dt>라이선스</dt><dd>{TIER_NAME[o.tier]}</dd></div><div><dt>금액</dt><dd>{won(o.amount)}</dd></div><div><dt>결제</dt><dd>{MODE_NAME[o.mode]}</dd></div><div><dt>구매한 날</dt><dd>{minute(o.paid_at)}</dd></div><div><dt>주문 번호</dt><dd className="mono tiny">{o.id}</dd></div></dl>
          {o.status === "paid" && (can.ok ? <><p className="hint">{minute(can.until)}까지 환불할 수 있습니다.</p><RefundForm order={o.id} /></> : <p className="hint">{can.why}.</p>)}</section>
      </div>
    </div>
  );
}
