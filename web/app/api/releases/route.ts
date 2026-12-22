import { AUDIENCE, verifyAction } from "@/lib/server/github";
import { db } from "@/lib/server/db";
import { log, receive } from "@/lib/server/shop";
const fail = (status: number, message: string) => Response.json({ error: { message } }, { status });
/** 키트 저장소의 GitHub Actions(scripts/release.mjs)가 부른다 */
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return fail(401, "인증이 필요합니다");
  let sha: string;
  try { sha = await verifyAction(token); } catch (e) { console.error("검사 결과 인증 실패", AUDIENCE, (e as Error).message); return fail(401, "인증하지 못했습니다"); }
  try {
    const body = await req.json(), d = await db(), r = await receive(d, body, sha);
    await log(d, "자동 검사", r.status === "released" ? "이미 판매한 버전이라 바꾸지 않음" : r.status === "ready" ? "검사 통과" : "검사에서 막힘", String(body.result.version), r.reasons.join(" / "));
    return Response.json({ data: r });
  } catch (e) { console.error("검사 결과 저장 실패", (e as Error).message); return fail(400, (e as Error).message); }
}
