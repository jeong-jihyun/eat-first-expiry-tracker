import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "./globals.css";
import { Nav } from "@/components/nav";

export const metadata: Metadata = {
  title: { default: "첫줄키트", template: "%s | 첫줄키트" },
  description: "AI로 앱을 만들 때 먼저 까는 기본 코드. 로그인 같은 기본은 만들어 뒀습니다.",
  robots: { index: false, follow: false }, // 판매를 시작할 때 푼다
};
export const viewport: Viewport = { themeColor: "#FFFFFF", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko"><body>
      <a className="skip" href="#main">본문으로 바로 가기</a>
      <header className="site"><div className="wrap">
        <Link href="/" className="logo"><img src="/art/logo.png" width={32} height={32} alt="" />첫줄키트</Link>
        <Nav place="top" />
      </div></header>
      <main id="main">{children}</main>
      <footer className="site-foot"><div className="wrap">
        <p><b>첫줄키트</b> 준비 중인 서비스입니다. 아직 판매하지 않습니다. <Link href="/support">문의</Link></p>
      </div></footer>
      <Nav place="bottom" />
    </body></html>
  );
}
