import "server-only";
import { PROVIDER_IDS, type ProviderId } from "../core";

// 공용 로그인 앱('정지현 프로젝트 로그인')의 키를 쓴다. 키가 있는 곳만 버튼이 보인다.
type Profile = { id: string; name: string | null; email: string | null };
type Conf = { env: string; auth: string; token: string; me: string; scope?: string; read: (j: any) => Profile };
const CONF: Record<ProviderId, Conf> = {
  google: { env: "GOOGLE", auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", me: "https://openidconnect.googleapis.com/v1/userinfo", scope: "openid email profile",
    read: (j) => ({ id: j.sub, name: j.name, email: j.email_verified ? j.email : null }) },
  kakao: { env: "KAKAO", auth: "https://kauth.kakao.com/oauth/authorize", token: "https://kauth.kakao.com/oauth/token", me: "https://kapi.kakao.com/v2/user/me",
    read: (j) => ({ id: j.id, name: j.kakao_account?.profile?.nickname ?? j.properties?.nickname, email: j.kakao_account?.is_email_verified ? j.kakao_account.email : null }) },
  naver: { env: "NAVER", auth: "https://nid.naver.com/oauth2.0/authorize", token: "https://nid.naver.com/oauth2.0/token", me: "https://openapi.naver.com/v1/nid/me",
    read: (j) => ({ id: j.response?.id, name: j.response?.nickname ?? j.response?.name, email: j.response?.email }) },
};
const id = (p: ProviderId) => process.env[`${CONF[p].env}_CLIENT_ID`]?.trim();
const secret = (p: ProviderId) => process.env[`${CONF[p].env}_CLIENT_SECRET`]?.trim();
export const readyProviders = () => PROVIDER_IDS.filter((p) => id(p) && secret(p));

// 자동 점검용 가짜 로그인 서버. Vercel에서는 절대 켜지지 않는다.
const testOrigin = () => (process.env.VERCEL ? undefined : process.env.OAUTH_TEST_ORIGIN);
const url = (p: ProviderId, k: "auth" | "token" | "me") => (testOrigin() ? `${testOrigin()}/${p}/${k}` : CONF[p][k]);

/** 요청 머리글(Host)은 꾸밀 수 있으므로 믿지 않고 정해 둔 주소만 쓴다 */
export function siteUrl(): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  return process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
}
const callback = (p: ProviderId) => `${siteUrl()}/api/auth/${p}/callback`;

export function authorizeUrl(p: ProviderId, state: string): string {
  const q = new URLSearchParams({ response_type: "code", client_id: id(p)!, redirect_uri: callback(p), state });
  if (CONF[p].scope) q.set("scope", CONF[p].scope!);
  if (p === "google") q.set("prompt", "select_account");
  return `${url(p, "auth")}?${q}`;
}
export async function fetchProfile(p: ProviderId, code: string, state: string): Promise<Profile> {
  const body = new URLSearchParams({ grant_type: "authorization_code", client_id: id(p)!, client_secret: secret(p)!, code, redirect_uri: callback(p), state });
  const r = await fetch(url(p, "token"), { method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || typeof t.access_token !== "string") throw new Error(`token ${r.status} ${t.error ?? ""}`);
  const m = await fetch(url(p, "me"), { headers: { Authorization: `Bearer ${t.access_token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!m.ok) throw new Error(`profile ${m.status}`);
  const x = CONF[p].read(await m.json());
  if (!x.id) throw new Error("profile without id");
  return { id: String(x.id), name: x.name ?? null, email: x.email ?? null };
}
