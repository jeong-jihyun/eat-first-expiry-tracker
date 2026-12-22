// 판매·버전·환불 규칙. 화면이나 데이터베이스 없이 시험할 수 있는 순수 함수만 둔다 (tests/rules.test.ts)
export type Tier = "solo" | "team";
export const isTier = (x: unknown): x is Tier => x === "solo" || x === "team";
export const TIER_NAME: Record<Tier, string> = { solo: "개인", team: "팀" };
export type OrderStatus = "pending" | "paid" | "failed" | "refunding" | "refunded";
export type Mode = "practice" | "test" | "live";
export type Order = { id: string; user_id: string | null; tier: Tier; amount: number; status: OrderStatus; mode: Mode; payment_key: string | null; created_at: string; paid_at: string | null; downloaded_at: string | null; refunded_at: string | null; refund_reason: string | null };
export const MODE_NAME: Record<Mode, string> = { practice: "연습 결제", test: "토스 시험 결제", live: "실제 결제" };
export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const KST = 9 * 3600_000;
export const day = (iso: string) => new Date(Date.parse(iso) + KST).toISOString().slice(0, 10).replaceAll("-", ". ");
export const minute = (iso: string) => `${day(iso)} ${new Date(Date.parse(iso) + KST).toISOString().slice(11, 16)}`;
export const monthKey = (iso: string) => new Date(Date.parse(iso) + KST).toISOString().slice(0, 7);

/* 환불: 내려받기 전, 결제 뒤 7일 안이면 구매자가 직접 한다 */
export const REFUND_DAYS = 7;
export function refundCheck(o: Pick<Order, "status" | "paid_at" | "downloaded_at">, now = Date.now()): { ok: true; until: string } | { ok: false; why: string } {
  if (o.status !== "paid" || !o.paid_at) return { ok: false, why: "환불할 수 없는 상태입니다" };
  if (o.downloaded_at) return { ok: false, why: "키트를 내려받아 직접 환불할 수 없습니다. 문제가 있으면 문의를 남겨 주세요" };
  const until = Date.parse(o.paid_at) + REFUND_DAYS * 86400_000;
  return now <= until ? { ok: true, until: new Date(until).toISOString() } : { ok: false, why: `결제한 지 ${REFUND_DAYS}일이 지나 직접 환불할 수 없습니다` };
}

/* 버전과 검사 */
export type VersionStatus = "blocked" | "ready" | "selling" | "old";
export const STATUS_NAME: Record<VersionStatus, string> = { blocked: "막힘", ready: "배포 가능", selling: "판매 중", old: "지난 버전" };
export type Manifest = { env: string[]; migrations: string[]; deps: Record<string, string> };
export type Result = {
  version: string; commit: string; node: string; checkedAt: string;
  tests: { passed: number; total: number }; build: { ok: boolean; seconds: number };
  secrets: { files: number; list: { file: string; line: number; kind: string }[] };
  licenses: { list: { name: string; version: string; license: string; result: "ok" | "review" | "restricted" }[] };
  firstRun: { ok: boolean; seconds: number; commands: string[] } | null;
  testPayments: boolean; hasNotices: boolean; manifest: Manifest;
};
export const VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
export function compareVersion(a: string, b: string): number {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}
const str = (v: unknown, max = 300) => { if (typeof v !== "string" || v.length > max) throw new Error("글자 값이 올바르지 않음"); return v; };
const num = (v: unknown) => { if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) throw new Error("숫자 값이 올바르지 않음"); return v; };
const list = (v: unknown, max: number) => { if (!Array.isArray(v) || v.length > max) throw new Error("목록 값이 올바르지 않음"); return v as any[]; };
/** 밖에서 온 검사 결과를 모양까지 확인해서 받는다. 어긋나면 받지 않는다. */
export function parseResult(raw: any): Result {
  const r: Result = {
    version: str(raw?.version), commit: str(raw?.commit), node: str(raw?.node, 40), checkedAt: new Date(str(raw?.checkedAt)).toISOString(),
    tests: { passed: num(raw?.tests?.passed), total: num(raw?.tests?.total) },
    build: { ok: raw?.build?.ok === true, seconds: num(raw?.build?.seconds) },
    secrets: { files: num(raw?.secrets?.files), list: list(raw?.secrets?.list, 200).map((x) => ({ file: str(x.file), line: num(x.line), kind: str(x.kind) })) },
    licenses: { list: list(raw?.licenses?.list, 3000).map((x) => ({ name: str(x.name), version: str(x.version), license: str(x.license), result: ["ok", "review"].includes(x.result) ? x.result : "restricted" })) },
    firstRun: raw?.firstRun ? { ok: raw.firstRun.ok === true, seconds: num(raw.firstRun.seconds), commands: list(raw.firstRun.commands, 10).map((x) => str(x)) } : null,
    testPayments: raw?.testPayments === true, hasNotices: raw?.hasNotices === true,
    manifest: { env: list(raw?.manifest?.env, 200).map((x) => str(x)), migrations: list(raw?.manifest?.migrations, 500).map((x) => str(x)), deps: Object.fromEntries(Object.entries(raw?.manifest?.deps ?? {}).slice(0, 500).map(([k, v]) => [str(k), str(v)])) },
  };
  if (!VERSION_RE.test(r.version)) throw new Error("버전 형식을 확인해 주세요");
  if (!/^[0-9a-f]{40}$/.test(r.commit)) throw new Error("커밋 값이 올바르지 않음");
  return r;
}
export type Check = { name: string; state: "통과" | "경고" | "실패"; text: string; blocks: boolean };
export function judge(r: Result): Check[] {
  const n = (k: string) => r.licenses.list.filter((l) => l.result === k).length, bad = n("restricted"), review = n("review");
  return [
    { name: "자동 테스트", blocks: true, state: r.tests.total > 0 && r.tests.passed === r.tests.total ? "통과" : "실패", text: r.tests.total ? `${r.tests.total}개 중 ${r.tests.passed}개 통과` : "돌린 테스트가 없습니다" },
    { name: "프로덕션 빌드", blocks: true, state: r.build.ok ? "통과" : "실패", text: r.build.ok ? `${r.build.seconds}초 만에 빌드됨` : "빌드하지 못했습니다" },
    { name: "비밀값 검사", blocks: true, state: r.secrets.list.length ? "실패" : "통과", text: `파일 ${r.secrets.files}개에서 키처럼 생긴 문자열 ${r.secrets.list.length}개` },
    { name: "라이선스", blocks: true, state: bad || !r.licenses.list.length ? "실패" : review ? "경고" : "통과", text: r.licenses.list.length ? `${r.licenses.list.length}개 중 재판매 불가 ${bad}개, 조건 확인 ${review}개` : "라이브러리 목록이 없습니다" },
    { name: "오픈소스 고지 파일", blocks: true, state: r.hasNotices ? "통과" : "실패", text: r.hasNotices ? "판매 파일에 들어 있습니다" : "판매 파일에 없습니다" },
    { name: "첫 실행", blocks: false, state: r.firstRun?.ok ? "통과" : "경고", text: r.firstRun?.ok ? `새 컴퓨터에서 명령 ${r.firstRun.commands.length}개, ${r.firstRun.seconds}초` : "새 컴퓨터에서 켜 보지 못했습니다" },
    { name: "결제 시험 모드", blocks: false, state: r.testPayments ? "통과" : "경고", text: r.testPayments ? "처음에는 실제 결제가 꺼져 있습니다" : "예시 파일의 결제 키를 확인해 주세요" },
  ];
}
export const blockers = (r: Result) => judge(r).filter((c) => c.blocks && c.state === "실패").map((c) => `${c.name}: ${c.text}`);

/** 이전 버전에서 옮길 때 할 일을 두 버전의 차이에서 뽑는다 */
export function upgradeSteps(prev: Manifest | null, next: Manifest): string[] {
  if (!prev) return [];
  const out: string[] = [], add = next.env.filter((e) => !prev.env.includes(e)), gone = prev.env.filter((e) => !next.env.includes(e)), mig = next.migrations.filter((m) => !prev.migrations.includes(m));
  if (add.length) out.push(`환경변수 추가: ${add.join(", ")}`);
  if (gone.length) out.push(`더 쓰지 않는 환경변수: ${gone.join(", ")}`);
  if (mig.length) out.push(`데이터베이스에 차례로 실행: ${mig.join(", ")}`);
  const deps = Object.entries(next.deps).filter(([k, v]) => prev.deps[k] !== v).map(([k, v]) => `${k} ${prev.deps[k] ? `${prev.deps[k]} → ` : ""}${v}`), lost = Object.keys(prev.deps).filter((k) => !(k in next.deps));
  if (deps.length) out.push(`라이브러리 변경: ${deps.join(", ")}`);
  if (lost.length) out.push(`빠진 라이브러리: ${lost.join(", ")}`);
  if (deps.length || lost.length) out.push("npm install을 다시 실행");
  return out;
}

/* 외부 판매 CSV (Gumroad 내보내기) */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && cell === "") quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (quoted) throw new Error("따옴표가 닫히지 않은 줄이 있습니다");
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
export type OutsideSale = { id: string; item: string; tier: Tier | null; email: string; price: string; refunded: boolean; sold_at: string };
export function readGumroad(text: string): { sales: OutsideSale[]; skipped: number } {
  const [head, ...rows] = parseCsv(text);
  const find = (re: RegExp) => (head ?? []).findIndex((h) => re.test(h.trim()));
  const id = find(/^purchase id$/i), email = find(/^purchase email$/i), item = find(/^item name$/i), price = find(/^sale price/i), date = find(/^purchase date$/i), variant = find(/^variants?/i);
  const refunds = (head ?? []).flatMap((h, i) => (/^(fully )?refunded\??$/i.test(h.trim()) ? [i] : []));
  if (id < 0 || email < 0) throw new Error("CSV 형식을 확인해 주세요. Purchase ID와 Purchase Email 칸이 필요합니다");
  const sales = new Map<string, OutsideSale>(); let skipped = 0;
  for (const r of rows) {
    const g = (i: number, max: number) => (i < 0 ? "" : (r[i] ?? "").trim().slice(0, max)), key = g(id, 200), mail = g(email, 254).toLowerCase();
    if (!key || !mail.includes("@")) { skipped++; continue; } // 합계 줄
    const kind = `${g(variant, 300)} ${g(item, 300)}`;
    sales.set(key, { id: key, item: g(item, 300), tier: /팀|team/i.test(kind) ? "team" : /개인|solo|personal|individual/i.test(kind) ? "solo" : null, email: mail, price: g(price, 40), refunded: refunds.some((i) => /^(1|true|yes|y)$/i.test(g(i, 10))), sold_at: g(date, 60) });
  }
  return { sales: [...sales.values()], skipped };
}
/** 엑셀이 수식으로 읽지 않게 막는다 */
export const csvCell = (v: unknown) => { const s = String(v ?? ""), t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return `"${t.replaceAll('"', '""')}"`; };

/* 저장소 초대: 빠진 사람과 환불했는데 남은 사람 */
export type Access = { order_id: string; github: string; invited_at: string; revoked_at: string | null };
export function accessTodo(orders: Order[], access: Access[], github: Map<string, string | null>) {
  const live = new Map(access.filter((a) => !a.revoked_at).map((a) => [a.order_id, a]));
  const paid = orders.filter((o) => o.status === "paid");
  const invite = paid.filter((o) => !live.has(o.id) && o.user_id);
  const keep = new Set(paid.flatMap((o) => (live.has(o.id) ? [live.get(o.id)!.github.toLowerCase()] : [])));
  return {
    invite: invite.filter((o) => github.get(o.user_id!)), noGithub: invite.filter((o) => !github.get(o.user_id!)),
    // 같은 GitHub 계정이 다른 유효한 구매로 들어와 있으면 내보내지 않는다
    revoke: orders.filter((o) => o.status === "refunded" && live.has(o.id)).map((o) => ({ order: o, access: live.get(o.id)!, shared: keep.has(live.get(o.id)!.github.toLowerCase()) })),
  };
}

/* 입력 확인 */
export type Errors = Record<string, string>;
export function checkText(v: Record<string, string>, rules: Record<string, [label: string, max: number]>): Errors {
  const e: Errors = {};
  for (const [k, [label, max]] of Object.entries(rules)) if (!v[k]) e[k] = `${label} 입력해 주세요`; else if (v[k].length > max) e[k] = `${max.toLocaleString("ko-KR")}자 이하로 줄여 주세요`;
  return e;
}
export const checkPrice = (v: string) => (/^\d{1,9}$/.test(v.replaceAll(",", "")) && Number(v.replaceAll(",", "")) <= 100_000_000 ? Number(v.replaceAll(",", "")) : null);
