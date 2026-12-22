import { NextResponse, type NextRequest } from "next/server";
import { isProvider, safeNext } from "@/lib/core";
import { fetchProfile, siteUrl } from "@/lib/server/oauth";
import { loginOptions, startSession } from "@/lib/server/session";
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params, q = req.nextUrl.searchParams;
  const go = (path: string) => { const r = NextResponse.redirect(siteUrl() + path); r.cookies.set("flk_oauth", "", { path: "/api/auth", maxAge: 0 }); return r; };
  let saved: unknown[] = [];
  try { saved = JSON.parse(req.cookies.get("flk_oauth")?.value ?? "[]"); } catch { /* 아래에서 막힌다 */ }
  if (!isProvider(provider) || !loginOptions().includes(provider)) return go("/me?error=not_ready");
  if (q.get("error")) return go("/me?error=cancelled");
  const code = q.get("code"), state = q.get("state");
  if (!code || !state || saved[0] !== provider || saved[1] !== state) return go("/me?error=expired");
  try {
    const p = await fetchProfile(provider, code, state);
    await startSession({ provider, providerId: p.id, name: p.name, email: p.email });
  } catch (e) { console.error("로그인 실패", provider, (e as Error).message); return go("/me?error=failed"); }
  return go(safeNext(saved[2]));
}
