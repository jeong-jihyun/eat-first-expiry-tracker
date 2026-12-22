import { canBuy } from "@/lib/server/guard";
import { db } from "@/lib/server/db";
import { currentMember } from "@/lib/server/session";
import { prices } from "@/lib/server/shop";
import { store } from "@/lib/server/store";
export async function GET() {
  const m = await currentMember(), buy = canBuy(m);
  const [kits, price] = await Promise.all([m ? store().alerts(m.id) : [], buy ? prices(await db()) : null]);
  return Response.json({ signedIn: Boolean(m), kits, price }, { headers: { "Cache-Control": "private, no-store" } });
}
