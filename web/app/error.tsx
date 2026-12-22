"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap page"><div className="empty" role="alert"><p><b>화면을 불러오지 못했습니다.</b></p><p>잠시 뒤 다시 눌러 주세요. 결제나 환불 중이었다면 내 구매에서 결과를 볼 수 있습니다.</p><button type="button" className="btn" onClick={() => reset()}>다시 불러오기</button><Link href="/library">내 구매 보기</Link></div></div>;
}
