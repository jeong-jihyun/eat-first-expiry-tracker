import Link from "next/link";
export default function NotFound() {
  return <div className="wrap page"><div className="empty"><p><b>없는 주소입니다.</b></p><p>주소를 다시 확인하거나 홈에서 찾아보세요.</p><Link href="/" className="btn fit">홈으로 가기</Link></div></div>;
}
