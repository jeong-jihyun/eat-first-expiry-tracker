import type { Metadata } from "next";
import Link from "next/link";
import { LoginPanel } from "@/components/login-panel";
import { LeaveForm, ProfileForm } from "@/components/profile-form";
import { PROVIDER_NAME, safeNext } from "@/lib/core";
import { PRODUCTS } from "@/lib/kit";
import { currentMember, loginOptions } from "@/lib/server/session";
import { store } from "@/lib/server/store";
import { logout } from "./actions";
export const metadata: Metadata = { title: "마이" };
const ERROR: Record<string, string> = { cancelled: "로그인을 취소했습니다.", expired: "로그인 시간이 지났습니다. 다시 눌러 주세요.", not_ready: "이 로그인은 아직 준비 중입니다.", failed: "로그인하지 못했습니다. 잠시 뒤 다시 해 주세요." };
export default async function MePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, m = await currentMember();
  if (!m) return <div className="wrap page">{typeof q.error === "string" && ERROR[q.error] && <p className="notice" role="alert">{ERROR[q.error]}</p>}{q.left && <p className="notice" role="status">탈퇴했습니다. 내 정보를 지웠습니다.</p>}<LoginPanel options={loginOptions()} next={safeNext(q.next)} title="로그인하고 키트를 받아 보세요" /></div>;
  const [providers, alerts] = await Promise.all([store().providers(m.id), store().alerts(m.id)]);
  return (
    <div className="wrap page"><div className="title-band"><div><h1>{m.name}님</h1><p>{providers.map((p) => PROVIDER_NAME[p]).join(", ")}로 로그인했습니다.</p></div><form action={logout}><button className="btn ghost">로그아웃</button></form></div>
      <div className="me-cols">
        <section><h2>내 정보</h2><ProfileForm initial={{ name: m.name, email: m.email ?? "", github: m.github ?? "" }} /></section>
        <section><h2>출시 알림</h2>{alerts.length ? <ul className="plain">{PRODUCTS.filter((p) => alerts.includes(p.id)).map((p) => <li key={p.id}><Link href={`/kits/${p.id}`}>{p.name}</Link></li>)}</ul> : <p className="hint">신청한 알림이 없습니다. <Link href="/kits">키트 보기</Link></p>}
          <h2>도움</h2><ul className="plain"><li><Link href="/library">내 구매</Link></li><li><Link href="/support">문의</Link></li>{m.role === "maker" && <li><Link href="/admin">관리 화면</Link></li>}</ul><LeaveForm /></section>
      </div></div>
  );
}
