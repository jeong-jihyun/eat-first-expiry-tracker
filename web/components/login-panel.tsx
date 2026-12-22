import { PROVIDER_NAME, type ProviderId } from "@/lib/core";
export function LoginPanel({ options, next }: { options: ProviderId[]; next: string }) {
  if (!options.length) return <div className="empty"><p><b>로그인을 준비하고 있습니다.</b></p><p>곧 구글, 카카오, 네이버로 로그인할 수 있습니다.</p></div>;
  return <div className="login card"><h2>로그인</h2><p>처음이면 자동으로 가입됩니다.</p>{options.map((p) => <a key={p} className={`btn sns sns-${p}`} href={`/api/auth/${p}/start?next=${encodeURIComponent(next)}`}>{PROVIDER_NAME[p]}로 계속하기</a>)}</div>;
}
