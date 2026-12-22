import type { Metadata } from "next";
import Link from "next/link";
import { LoginPanel } from "@/components/login-panel";
import { currentMember, loginOptions } from "@/lib/server/session";
export const metadata: Metadata = { title: "내 구매" };
export default async function LibraryPage() {
  const m = await currentMember();
  return (
    <div className="wrap page"><div className="page-head"><h1>내 구매</h1>{!m && <p>로그인하면 구매한 키트가 여기에 보입니다.</p>}</div>
      {m ? <div className="empty"><img src="/art/gift.webp" width={213} height={160} alt="" /><p><b>아직 구매한 키트가 없습니다.</b></p><p>판매를 시작하면 구매한 버전과 설치 안내가 여기에 모입니다.</p><Link href="/kits" className="btn fit">키트 살펴보기</Link></div> : <LoginPanel options={loginOptions()} next="/library" />}
    </div>
  );
}
