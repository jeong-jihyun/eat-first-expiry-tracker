import type { Metadata } from "next";
import Link from "next/link";
import { LoginPanel } from "@/components/login-panel";
import { currentMember, loginOptions } from "@/lib/server/session";
export const metadata: Metadata = { title: "내 구매" };
export default async function LibraryPage() {
  const m = await currentMember();
  return (
    <div className="wrap page">{m && <div className="title-band"><div><h1>내 구매</h1><p>구매한 버전과 설치 안내를 보는 곳입니다.</p></div></div>}
      {m ? <div className="empty"><img src="/art/gift.webp" width={213} height={160} alt="" /><p><b>아직 구매한 키트가 없습니다.</b></p><p>판매를 시작하면 구매한 버전과 설치 안내가 여기에 모입니다.</p><Link href="/kits" className="btn fit">키트 살펴보기</Link></div> : <LoginPanel options={loginOptions()} next="/library" title="로그인하고 구매한 키트를 확인하세요" />}
    </div>
  );
}
