"use client";
import { useEffect, useRef, useState } from "react";

// 키트로 만든 앱이 어떻게 움직이는지 브라우저 안에서만 보여 주는 체험 화면.
// 서버 호출·저장·결제는 하나도 일어나지 않는다.
type Step = "blank" | "login" | "pay" | "dash";
const STEPS: { id: Step; label: string; file: string; code: string[] }[] = [
  { id: "blank", label: "첫 줄", file: "터미널", code: ["npm run demo"] },
  { id: "login", label: "로그인", file: "app/(auth)/login/page.tsx", code: ["if (await currentUser()) redirect(next);", "", "return (", "  <div className=\"card\">", "    <h1>로그인</h1>", "    <ActionForm action={signIn} />", "    <SocialButtons next={next} />", "  </div>", ");"] },
  { id: "pay", label: "결제", file: "lib/core/payments.ts", code: ["const order = await store.get(orderId);", "", "if (order.amount !== amount) {", "  throw new PaymentError(", "    \"AMOUNT_MISMATCH\");", "}", "", "await gateway.confirm({ paymentKey,", "  orderId, amount: order.amount });"] },
  { id: "dash", label: "대시보드", file: "app/(app)/dashboard/page.tsx", code: ["await requireAdmin(\"/dashboard\");", "const orders = await b.listOrders();", "const s = summarize(orders);", "", "return (", "  <dl className=\"stats\">", "    <dt>이번 달 매출</dt>", "    <dd>{won(s.month)}</dd>", "  </dl>", ");"] },
];
const BARS = [32, 48, 40, 66, 52, 74];

export function KitDemo() {
  const [step, setStep] = useState<Step>("blank");
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const cur = STEPS.find((s) => s.id === step)!;

  function go(next: Step) { clearTimeout(timer.current); setBusy(false); setStep(next); }
  function pay() {
    setBusy(true);
    timer.current = setTimeout(() => { setPaid(true); setBusy(false); setStep("dash"); }, 700);
  }

  return (
    <section className="demo" aria-label="키트 체험">
      <div className="demo-steps" role="group" aria-label="체험 화면 고르기">
        {STEPS.map((s) => <button key={s.id} type="button" aria-pressed={s.id === step} onClick={() => go(s.id)}>{s.label}</button>)}
      </div>
      <div className="demo-body">
        <div className="editor">
          <p className="editor-file">{cur.file}</p>
          <pre tabIndex={0} aria-label="예시 코드"><code>{cur.code.map((l, i) => (
            <span className="ln" key={i}><i>{i + 1}</i><span>{l}{i === cur.code.length - 1 && <b className="cursor" />}</span></span>
          ))}</code></pre>
        </div>
        <div className="screen" aria-live="polite">
          {step === "blank" && (
            <div className="scr scr-center">
              <p className="scr-title">아직 빈 화면입니다</p>
              <p className="scr-sub">명령을 실행하면 로그인 화면이 뜹니다.</p>
              <button type="button" className="btn" onClick={() => go("login")}>실행하기</button>
            </div>
          )}
          {step === "login" && (
            <div className="scr">
              <p className="scr-title">로그인</p>
              <span className="fake-label">이메일</span><span className="fake-input">hello@example.com</span>
              <span className="fake-label">비밀번호</span><span className="fake-input">••••••••</span>
              <button type="button" className="btn" onClick={() => go("pay")}>예시 계정으로 로그인</button>
            </div>
          )}
          {step === "pay" && (
            <div className="scr">
              <p className="scr-title">프로 요금제 결제</p>
              <p className="tag">테스트 모드</p>
              <dl className="scr-sum"><div><dt>프로 1개월</dt><dd>9,900원</dd></div><div><dt>결제할 금액</dt><dd><b>9,900원</b></dd></div></dl>
              <button type="button" className="btn" disabled={busy} onClick={pay}>{busy ? "금액 확인 중" : "테스트로 결제하기"}</button>
              <p className="scr-sub">실제 돈은 나가지 않습니다.</p>
            </div>
          )}
          {step === "dash" && (
            <div className="scr">
              <p className="scr-title">이번 달 매출</p>
              <p className="scr-num">{paid ? "326,700원" : "316,800원"}</p>
              <div className="bars" role="img" aria-label="최근 6개월 매출 막대그래프 예시">{BARS.map((b, i) => <i key={i} style={{ height: `${i === 5 && paid ? b + 12 : b}%` }} className={i === 5 ? "now" : ""} />)}</div>
              <div className="scr-order"><span>프로 1개월</span><b>{paid ? "방금 결제됨" : "결제 전"}</b></div>
              <button type="button" className="btn ghost" onClick={() => { setPaid(false); go("blank"); }}>처음부터 다시</button>
            </div>
          )}
        </div>
      </div>
      <p className="demo-note">키트로 만든 앱의 흐름을 줄여 보여 주는 화면입니다. 숫자는 예시이고, 입력이나 결제는 저장되지 않습니다.</p>
    </section>
  );
}
