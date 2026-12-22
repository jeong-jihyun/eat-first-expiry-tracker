import Link from "next/link";
import { KitDemo } from "@/components/kit-demo";
import { Checks } from "@/components/checks";
import { ProductCard } from "@/components/product-card";
import { Mini } from "@/components/mini";
import { DEMO_URL, PRODUCTS } from "@/lib/kit";

export default function Home() {
  return (
    <>
      <div className="wrap top">
        <section className="banner">
          <div className="banner-text">
            <h1>AI로 앱을 만들 때 <br />먼저 까는 기본 코드</h1>
            <p>로그인은 이미 있습니다. 나머지만 AI에게 시키세요.</p>
            <Link href="/kits/nextjs" className="btn fit">키트 살펴보기</Link>
          </div>
          <div className="banner-art"><Mini kind="hero" /></div>
        </section>
        <ol className="how" aria-label="쓰는 순서">
          <li><b>키트를 고릅니다</b><span>만들 앱에 맞는 것으로</span></li>
          <li><b>내려받아 켭니다</b><span>로그인 화면이 뜹니다</span></li>
          <li><b>AI에게 시킵니다</b><span>&ldquo;예약 화면 만들어 줘&rdquo;</span></li>
        </ol>
      </div>

      <section className="band plain-band"><div className="wrap">
        <div className="head"><h2>키트 고르기</h2></div>
        <div className="products">{PRODUCTS.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </div></section>

      <section className="band" id="demo"><div className="wrap">
        <div className="head"><h2>Next.js 키트 미리 써 보기</h2><p>버튼을 눌러 화면을 넘겨 보세요. 함께 보이는 코드가 그 화면을 만듭니다.</p></div>
        <KitDemo />
        <p className="try"><a className="btn" href={DEMO_URL} target="_blank" rel="noreferrer">실제 키트 체험하기</a><span>새 창에서 키트로 만든 앱이 열립니다.</span></p>
      </div></section>

      <section className="band soft"><div className="wrap split">
        <div className="launch"><img src="/art/rocket.webp" width={592} height={578} alt="" /><div className="head"><h2>네 가지를 확인한 코드만 드립니다</h2><p>하나라도 실패한 버전은 내보내지 않습니다. 아래는 첫 버전의 실제 검사 결과입니다.</p></div></div>
        <Checks />
      </div></section>
    </>
  );
}
