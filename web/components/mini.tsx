/** 키트 화면을 CSS로 그린 작은 창. 그림 파일이 없어 어떤 크기에서도 선명하다. 색과 모양은 globals.css의 .mini */
export function Mini({ kind }: { kind: string }) {
  return (
    <span className={`mini mini-${kind}`} aria-hidden="true">
      <span className="mini-bar"><i /><i /><i /></span>
      {kind === "hero" && <span className="mini-body mini-app">{["회원가입", "로그인"].map((t) => <span key={t} className="mini-done"><i />{t}<em>완성</em></span>)}<span className="mini-ask">예약 화면 만들어 줘</span><span className="mini-new"><i /><i /><i /></span></span>}
      {kind === "nextjs" && <span className="mini-body mini-app"><span className="mini-hello"><i /><b>환영합니다</b></span>{["회원가입", "로그인", "내 화면"].map((t) => <span key={t} className="mini-done"><i />{t}</span>)}</span>}
      {kind === "react" && <span className="mini-body mini-split"><span className="mini-side"><i /><i /><i /><i /></span><span className="mini-tiles"><i /><i /><i /><i /></span></span>}
      {kind === "ai-saas" && <span className="mini-body mini-chat"><span className="me">요약해 줘</span><span className="ai"><i /><i /></span><span className="me short">고마워</span></span>}
    </span>
  );
}
