// 상점에 보이는 키트 정보는 모두 이 파일에서 나온다.
// state: "planned" = 아직 코드가 없음, "ready" = 키트 저장소에 코드와 시험이 있음
export type FeatureGroup = "로그인" | "결제" | "대시보드" | "운영";
export type Feature = {
  id: string; group: FeatureGroup; name: string; summary: string; detail: string; file: string;
  state: "planned" | "ready";
};

export const GROUPS: FeatureGroup[] = ["로그인", "결제", "대시보드", "운영"];

export const FEATURES: Feature[] = [
  { id: "email-login", group: "로그인", name: "이메일 로그인", summary: "가입, 로그인, 로그아웃", detail: "이메일과 비밀번호로 가입하고 로그인합니다. 비밀번호를 잊었을 때 다시 정하는 화면도 들어갑니다.", file: "app/(auth)/login/page.tsx", state: "ready" },
  { id: "social-login", group: "로그인", name: "소셜 로그인", summary: "구글과 카카오 버튼", detail: "Supabase에 키를 넣으면 버튼이 켜집니다. 키가 없으면 버튼을 숨겨서 눌러도 안 되는 상황을 막습니다.", file: "components/social-buttons.tsx", state: "ready" },
  { id: "guard", group: "로그인", name: "로그인한 사람만 보는 화면", summary: "주소를 직접 쳐도 막힘", detail: "로그인하지 않으면 로그인 화면으로 보내고, 로그인하면 원래 보려던 화면으로 돌아옵니다. 서버에서 확인합니다.", file: "lib/auth.ts", state: "ready" },
  { id: "toss", group: "결제", name: "토스페이먼츠 결제창", summary: "처음에는 테스트 모드", detail: "테스트 키로 시작하므로 실제 돈이 나가지 않습니다. 운영 키는 구매자가 환경변수에 직접 넣습니다.", file: "app/checkout/page.tsx", state: "ready" },
  { id: "confirm", group: "결제", name: "결제 금액 서버 확인", summary: "화면에서 바꾼 금액은 거절", detail: "주문할 때 저장한 금액과 결제된 금액이 같은지 서버에서 다시 봅니다. 다르면 승인하지 않습니다.", file: "app/api/payments/confirm/route.ts", state: "ready" },
  { id: "webhook", group: "결제", name: "결제 알림 중복 처리", summary: "같은 알림이 두 번 와도 한 번만", detail: "토스에서 보내는 결제 상태 알림을 받아 주문을 갱신합니다. 이미 처리한 알림은 건너뜁니다.", file: "app/api/payments/webhook/route.ts", state: "ready" },
  { id: "overview", group: "대시보드", name: "매출 요약", summary: "이번 달 매출, 주문, 회원", detail: "오늘과 이번 달 숫자, 날짜별 막대그래프를 보여 줍니다. 자료가 없을 때 보이는 빈 화면도 들어갑니다.", file: "app/(app)/dashboard/page.tsx", state: "ready" },
  { id: "orders", group: "대시보드", name: "주문 목록", summary: "상태별로 보기와 환불", detail: "결제 완료, 취소, 환불을 나눠 보고 주문 하나를 열어 환불을 요청할 수 있습니다.", file: "app/(app)/orders/page.tsx", state: "ready" },
  { id: "account", group: "대시보드", name: "계정 설정", summary: "이름과 비밀번호, 탈퇴", detail: "이름과 비밀번호를 바꾸고 탈퇴할 수 있습니다. 탈퇴하면 어떤 자료가 지워지는지 먼저 알려 줍니다.", file: "app/(app)/account/page.tsx", state: "ready" },
  { id: "env", group: "운영", name: "환경변수 점검", summary: "빠진 키를 이름으로 알려 줌", detail: "앱을 켤 때 필요한 값이 빠졌으면 어떤 이름의 값이 어디에 필요한지 알려 줍니다. 예시 파일에는 빈 값만 들어 있습니다.", file: "lib/core/env.ts", state: "ready" },
  { id: "secret-scan", group: "운영", name: "비밀값 검사", summary: "코드에 섞인 키를 찾음", detail: "API 키나 토큰처럼 생긴 문자열을 찾아 파일과 줄 번호를 알려 줍니다. 모양으로 찾기 때문에 놓칠 수 있어 사람이 한 번 더 확인해야 합니다.", file: "scripts/scan-secrets.mjs", state: "ready" },
  { id: "notices", group: "운영", name: "오픈소스 고지 파일", summary: "쓴 라이브러리와 라이선스 목록", detail: "설치된 라이브러리의 라이선스를 모아 고지 파일을 만듭니다. 재판매할 수 없거나 불분명한 것은 따로 표시합니다.", file: "scripts/licenses.mjs", state: "ready" },
];

export type CheckState = "통과" | "경고" | "실패" | "미실행";
// 키트 저장소의 check-result.json(0.1.0, 커밋 a3d3902)에서 옮긴 실제 결과. 새 버전을 검사하면 함께 고친다.
export const KIT_VERSION = "0.1.0";
export const DEMO_URL = "https://first-line-kit-demo.vercel.app";
export const CHECKED_AT = "2026년 12월 22일";
export const CHECKS: { name: string; rule: string; state: CheckState }[] = [
  { name: "자동 테스트", rule: "27개 중 27개 통과", state: "통과" },
  { name: "프로덕션 빌드", rule: "오류 없이 빌드됨", state: "통과" },
  { name: "비밀값 검사", rule: "키처럼 생긴 문자열 0개. 모양으로 찾으므로 놓칠 수 있습니다", state: "통과" },
  { name: "라이선스 확인", rule: "79개 중 사용 불가 0개. 이미지 처리용 선택 항목 14개(LGPL)는 조건 확인이 필요합니다", state: "경고" },
];

export const STACK = [
  ["화면과 서버", "Next.js 16, React 19, TypeScript"],
  ["로그인과 데이터", "Supabase"],
  ["결제", "토스페이먼츠 (테스트 모드로 시작)"],
  ["실행 환경", "Node.js 22.18 이상"],
  ["배포", "Vercel 기준으로 안내"],
] as const;

export const LICENSES = [
  { id: "solo", name: "개인", scope: "내 프로젝트 1개", who: "혼자 만드는 개발자", rows: ["1개", "가능", "1명", "불가"] },
  { id: "team", name: "팀", scope: "상업 프로젝트 무제한", who: "여러 제품을 만드는 팀", rows: ["무제한", "가능", "팀원 전체", "불가"] },
] as const;
export const LICENSE_ROWS = ["만들 수 있는 프로젝트", "상업적 이용", "코드를 쓰는 사람", "키트 자체를 다시 팔기"];

export type Category = "starter" | "web" | "saas" | "full" | "ai";
export const CATEGORIES: { id: Category; name: string }[] = [
  { id: "starter", name: "시작 키트" }, { id: "web", name: "웹 앱" }, { id: "saas", name: "SaaS" },
  { id: "full", name: "풀스택" }, { id: "ai", name: "AI" },
];
export type Product = { id: string; name: string; summary: string; art: string; artW: number; artH: number; state: "만드는 중" | "준비 중"; categories: Category[] };
export const PRODUCTS: Product[] = [
  { id: "nextjs", name: "Next.js 시작 키트", summary: "로그인, 결제, 대시보드가 연결된 구독 서비스용 코드", art: "/art/kit-nextjs.webp", artW: 366, artH: 542, state: "만드는 중", categories: ["starter", "web", "saas", "full"] },
  { id: "react", name: "React 시작 키트", summary: "서버 없이 화면부터 만드는 TypeScript 코드", art: "/art/kit-react.webp", artW: 414, artH: 542, state: "준비 중", categories: ["starter", "web"] },
  { id: "ai-saas", name: "AI SaaS 템플릿", summary: "AI 기능을 요금제로 파는 서비스용 코드", art: "/art/kit-ai.webp", artW: 468, artH: 538, state: "준비 중", categories: ["saas", "full", "ai"] },
];
