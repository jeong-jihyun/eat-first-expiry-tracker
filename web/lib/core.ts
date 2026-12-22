// 시험하기 쉬운 순수 규칙 모음 (tests/core.test.ts)
export type ProviderId = "google" | "kakao" | "naver";
export const PROVIDER_IDS: ProviderId[] = ["google", "kakao", "naver"];
export const PROVIDER_NAME: Record<ProviderId, string> = { google: "구글", kakao: "카카오", naver: "네이버" };
export const isProvider = (x: unknown): x is ProviderId => PROVIDER_IDS.includes(x as ProviderId);

/** 로그인 뒤 돌아갈 주소. 다른 사이트로 보내는 주소는 막는다. */
export function safeNext(next: unknown, fallback = "/me"): string {
  if (typeof next !== "string" || !next.startsWith("/") || /[\\\x00-\x1f]/.test(next)) return fallback;
  try { const u = new URL(next, "http://flk.local"); return u.host === "flk.local" && !u.pathname.startsWith("//") && !u.pathname.startsWith("/api/") ? u.pathname + u.search : fallback; } catch { return fallback; }
}
export type ProfileInput = { name: string; email: string; github: string };
export function checkProfile(i: ProfileInput): Partial<Record<keyof ProfileInput, string>> {
  const e: Partial<Record<keyof ProfileInput, string>> = {};
  if (i.name.length < 1 || i.name.length > 30) e.name = "이름은 1자 이상 30자 이하로 입력해 주세요";
  if (i.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.email) || i.email.length > 254)) e.email = "이메일 주소를 확인해 주세요";
  if (i.github && (!/^[A-Za-z0-9](-?[A-Za-z0-9])*$/.test(i.github) || i.github.length > 39)) e.github = "아이디를 확인해 주세요. 영문, 숫자, -만 쓸 수 있습니다";
  return e;
}
/** https://github.com/아이디 나 @아이디 로 붙여 넣어도 아이디만 남긴다 */
export const cleanGithub = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
