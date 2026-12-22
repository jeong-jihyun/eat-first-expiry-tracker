import { NextResponse, type NextRequest } from "next/server";
import { isProvider, safeNext } from "@/lib/core";
import { authorizeUrl, siteUrl } from "@/lib/server/oauth";
import { loginOptions, token } from "@/lib/server/session";
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isProvider(provider) || !loginOptions().includes(provider)) return NextResponse.redirect(`${siteUrl()}/me?error=not_ready`);
  const state = token(), res = NextResponse.redirect(authorizeUrl(provider, state));
  res.cookies.set("flk_oauth", JSON.stringify([provider, state, safeNext(req.nextUrl.searchParams.get("next"))]), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return res;
}
