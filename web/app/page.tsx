import Link from "next/link";
import { KitDemo } from "@/components/kit-demo";
import { Checks } from "@/components/checks";
import { ProductCard } from "@/components/product-card";
import { Icon } from "@/components/icons";
import { CATEGORIES, DEMO_URL, PRODUCTS } from "@/lib/kit";

export default function Home() {
  return (
    <>
      <div className="wrap top">
        <section className="banner">
          <div className="banner-text">
            <h1>로그인과 결제가 <br />연결된 앱 시작 코드</h1>
            <p>내려받아 키만 넣고, 내 서비스의 첫 줄부터 쓰세요. 서비스를 직접 만드는 개발자를 위한 코드 묶음입니다.</p>
            <Link href="/kits/nextjs" className="btn fit">키트 살펴보기</Link>
          </div>
          <div className="banner-art" aria-hidden="true">
            <img src="/art/hero-laptop.webp" width={690} height={586} alt="" fetchPriority="high" />
            <div className="float f-cool"><i><Icon name="user" /></i><span><b>로그인</b>연결됨</span></div>
            <div className="float f-pay"><i><Icon name="card" /></i><span><b>9,900원</b>테스트 결제</span></div>
          </div>
        </section>
        <nav className="cats" aria-label="키트 종류">
          {CATEGORIES.map((c) => <Link key={c.id} href={`/kits?c=${c.id}`}><span><img src={`/art/cat-${c.id}.webp`} width={48} height={46} alt="" /></span>{c.name}</Link>)}
        </nav>
      </div>

      <section className="band plain-band"><div className="wrap">
        <div className="head"><h2>키트 고르기</h2></div>
        <div className="products">{PRODUCTS.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </div></section>

      <section className="band" id="demo"><div className="wrap">
        <div className="head"><h2>Next.js 키트 미리 써 보기</h2><p>로그인부터 결제, 매출 확인까지 눌러 보세요. 함께 보이는 코드가 그 화면을 만듭니다.</p></div>
        <KitDemo />
        <p className="try"><a className="btn" href={DEMO_URL} target="_blank" rel="noreferrer">실제 키트 체험하기</a><span>새 창에서 키트로 만든 앱이 열립니다.</span></p>
      </div></section>

      <section className="band soft"><div className="wrap split">
        <div className="launch"><img src="/art/rocket.webp" width={592} height={578} alt="" /><div className="head"><h2>네 가지를 통과한 버전만 팝니다</h2><p>하나라도 실패하면 판매 파일을 올릴 수 없습니다. 아래는 첫 버전의 실제 검사 결과입니다.</p></div></div>
        <Checks />
      </div></section>
    </>
  );
}
