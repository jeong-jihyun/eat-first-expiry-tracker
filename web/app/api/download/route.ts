import { db } from "@/lib/server/db";
import { siteUrl } from "@/lib/server/oauth";
import { currentMember } from "@/lib/server/session";
import { download } from "@/lib/server/shop";
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null), v = (k: string) => String(f?.get(k) ?? ""), order = v("order");
  const back = (why: string) => Response.redirect(`${siteUrl()}/library/${encodeURIComponent(order)}?error=${encodeURIComponent(why)}`, 303);
  const m = await currentMember();
  if (!m) return Response.redirect(`${siteUrl()}/library`, 303);
  const r = await download(await db(), m, order, v("version"), v("agree") === "1");
  if ("error" in r) return back(r.error);
  return new Response(new Uint8Array(r.data), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${r.name}"`, "Content-Length": String(r.data.length), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
