import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";

/* 키트 저장소의 GitHub Actions가 보낸 것인지 GitHub의 서명으로 확인한다. 따로 나눠 가진 비밀번호가 없다. */
export const KIT_REPO = "jeong-jihyun/first-line-kit-nextjs";
export const AUDIENCE = "first-line-kit-releases";
const ISSUER = "https://token.actions.githubusercontent.com";
// 자동 점검용 열쇠 주소. Vercel에서는 절대 켜지지 않는다.
const jwks = () => (process.env.VERCEL ? undefined : process.env.OIDC_TEST_JWKS) ?? `${ISSUER}/.well-known/jwks`;
let cached: ReturnType<typeof createRemoteJWKSet> | undefined;
const keys = () => (cached ??= createRemoteJWKSet(new URL(jwks())));
export async function verifyAction(token: string, keySet: Parameters<typeof jwtVerify>[1] = keys() as never): Promise<string> {
  const { payload: p } = await jwtVerify(token, keySet as never, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"], requiredClaims: ["exp", "sha"] });
  if (p.repository !== KIT_REPO || p.ref !== "refs/heads/main" || !["push", "workflow_dispatch"].includes(String(p.event_name))) throw new Error("허용하지 않은 저장소나 브랜치");
  return String(p.sha);
}

/* 구매자 초대. 개인 계정 저장소는 초대받은 사람에게 쓰기 권한까지 주므로 조직 소유 저장소일 때만 쓴다. */
const token = () => process.env.GITHUB_INVITE_TOKEN?.trim(), repo = () => process.env.GITHUB_INVITE_REPO?.trim() ?? "";
export const inviteReady = () => Boolean(token() && /^[\w.-]+\/[\w.-]+$/.test(repo()));
const api = (path: string, method = "GET", body?: object) => fetch(`https://api.github.com/repos/${repo()}${path}`, { method, cache: "no-store", signal: AbortSignal.timeout(15_000), body: body ? JSON.stringify(body) : undefined, headers: { Authorization: `Bearer ${token()}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
async function guard() {
  const r = await api(""), j = await r.json().catch(() => null);
  if (!r.ok) throw new Error("초대할 저장소를 열 수 없습니다. 토큰과 저장소 이름을 확인해 주세요");
  if (j.owner?.type !== "Organization" || j.private !== true) throw new Error("조직이 소유한 비공개 저장소가 아니라 초대하지 않았습니다. 개인 저장소에 초대하면 구매자가 코드를 고칠 수 있습니다");
}
export async function invite(user: string) {
  await guard();
  const r = await api(`/collaborators/${encodeURIComponent(user)}`, "PUT", { permission: "pull" });
  if (r.status !== 201 && r.status !== 204) throw new Error(r.status === 404 ? "GitHub에 없는 아이디입니다" : `GitHub가 초대를 거절했습니다 (${r.status})`);
}
export async function expel(user: string) {
  await guard();
  for (let page = 1; page <= 20; page++) { // 아직 수락하지 않은 초대도 거둔다
    const r = await api(`/invitations?per_page=100&page=${page}`); if (!r.ok) throw new Error(`초대 목록을 읽지 못했습니다 (${r.status})`);
    const l = (await r.json()) as { id: number; invitee?: { login: string } }[];
    for (const i of l) if (i.invitee?.login.toLowerCase() === user.toLowerCase()) { const d = await api(`/invitations/${i.id}`, "DELETE"); if (!d.ok) throw new Error(`초대를 거두지 못했습니다 (${d.status})`); }
    if (l.length < 100) break;
  }
  const r = await api(`/collaborators/${encodeURIComponent(user)}`, "DELETE");
  if (r.status !== 204 && r.status !== 404) throw new Error(`내보내지 못했습니다 (${r.status})`);
}
