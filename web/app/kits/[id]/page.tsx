import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertButton } from "@/components/alert-button";
import { Checks } from "@/components/checks";
import { FeatureList } from "@/components/feature-list";
import { Mini } from "@/components/mini";
import { LicensePicker } from "@/components/license-picker";
import { DEMO_URL, PRODUCTS, STACK } from "@/lib/kit";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const revalidate = 600; // 새 버전을 판매하면 바로 다시 만든다 (publish)
export function generateStaticParams() { return PRODUCTS.map((p) => ({ id: p.id })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: PRODUCTS.find((p) => p.id === id)?.name };
}

const TREE = `first-line-kit/
  app/
    (auth)/        로그인, 가입
    (app)/         대시보드, 주문, 계정
    checkout/      결제
    api/payments/  결제 확인, 알림
  components/      화면 조각
  lib/             로그인, 결제, 환경변수
  supabase/        데이터베이스 표
  scripts/         비밀값, 라이선스 검사
  tests/           자동 테스트
  .env.example     빈 값만 든 예시`;

export default async function KitPage({ params }: Props) {
  const { id } = await params;
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) notFound();
  const ready = p.id === "nextjs";
  return (
    <div className="wrap page">
      <div className="kit-hero"><div className="product-text"><span className={`badge ${ready ? "on" : ""}`}>{p.state}</span><h1>{p.name}</h1><p>{p.summary}</p>
        {ready && <a className="btn fit" href={DEMO_URL} target="_blank" rel="noreferrer">실제 키트 체험하기</a>}</div><span className={`art art-${p.id}`} aria-hidden="true"><Mini kind={p.id} /></span></div>
      {ready ? (
        <div className="kit-cols">
          <div className="kit-main">
            <section><h2>들어 있는 기능</h2><FeatureList /></section>
            <section><h2>기술 구성</h2><dl className="spec">{STACK.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
            <section><h2>폴더 구조</h2><pre className="tree" tabIndex={0} aria-label="폴더 구조">{TREE}</pre></section>
            <section><h2>검사 상태</h2><Checks /></section>
            <section><h2>들어 있지 않은 것</h2><ul className="plain"><li>구매자 앱을 대신 만들어 주는 작업</li><li>실제 결제 키 (직접 발급받아 넣어야 합니다)</li><li>매달 자동으로 빠져나가는 정기결제</li><li>휴대폰 앱 (iOS, 안드로이드)</li></ul></section>
          </div>
          <LicensePicker />
        </div>
      ) : (
        <div className="empty"><p><b>아직 구성을 정하는 중입니다.</b></p><p>Next.js 시작 키트를 마친 뒤 기능과 가격을 공개합니다.</p><AlertButton kitId={p.id} /><Link href="/kits/nextjs">Next.js 키트 먼저 보기</Link></div>
      )}
    </div>
  );
}
