import { currentMember } from "@/lib/server/session";
import { store } from "@/lib/server/store";
export async function GET() {
  const m = await currentMember();
  return Response.json({ signedIn: Boolean(m), kits: m ? await store().alerts(m.id) : [] }, { headers: { "Cache-Control": "private, no-store" } });
}
