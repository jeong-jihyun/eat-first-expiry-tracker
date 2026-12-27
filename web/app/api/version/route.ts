/** 지금 올라가 있는 앱의 번호. 열려 있는 옛 화면이 새로 바뀔 때를 안다 */
export const dynamic = "force-dynamic";
export const GET = () => new Response(process.env.VERCEL_GIT_COMMIT_SHA ?? "", { headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
