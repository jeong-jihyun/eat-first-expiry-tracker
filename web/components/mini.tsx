/** 키트 화면을 CSS로 그린 작은 창. 그림 파일이 없어 어떤 크기에서도 선명하다. 색과 모양은 globals.css의 .mini */
export function Mini({ kind }: { kind: string }) {
  return (
    <span className={`mini mini-${kind}`} aria-hidden="true">
      <span className="mini-bar"><i /><i /><i /></span>
      {kind === "nextjs" && <span className="mini-body"><span className="mini-row"><span className="mini-stat"><small>이번 달 매출</small><b>155,600원</b></span><span className="mini-stat sky"><small>주문</small><b>8건</b></span></span><span className="mini-chart">{[46, 30, 38, 62, 54, 42, 88].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</span></span>}
      {kind === "react" && <span className="mini-body mini-split"><span className="mini-side"><i /><i /><i /><i /></span><span className="mini-tiles"><i /><i /><i /><i /></span></span>}
      {kind === "ai-saas" && <span className="mini-body mini-chat"><span className="me">요약해 줘</span><span className="ai"><i /><i /></span><span className="me short">고마워</span></span>}
    </span>
  );
}
