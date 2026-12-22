import "server-only";
import type { ProviderId } from "../core.ts";
import { db, dbReady } from "./db.ts";

export type Member = { id: string; name: string; email: string | null; github: string | null; role: "buyer" | "maker"; sponsor: boolean };
export const storeReady = dbReady;
export const store = () => ({
  async login(i: { provider: ProviderId; providerId: string; name: string | null; email: string | null; tokenHash: string; days: number }) { await (await db()).rpc("flk_login", { p_provider: i.provider, p_provider_id: i.providerId, p_name: i.name ?? "", p_email: i.email ?? "", p_token_hash: i.tokenHash, p_days: i.days }); },
  async bySession(h: string) { return (await db()).rpc<Member | null>("flk_member", { p_token_hash: h }); },
  async endSession(h: string) { await (await db()).remove("flk_sessions", { eq: { token_hash: h } }); },
  async providers(u: string) { return (await (await db()).list<{ provider: ProviderId }>("flk_identities", { eq: { user_id: u } }, "provider")).map((x) => x.provider); },
  async update(u: string, p: { name: string; email: string | null; github: string | null }) { await (await db()).update("flk_users", { eq: { id: u } }, p); },
  async remove(u: string) { await (await db()).remove("flk_users", { eq: { id: u } }); },
  async alerts(u: string) { return (await (await db()).list<{ kit_id: string }>("flk_alerts", { eq: { user_id: u } }, "kit_id")).map((x) => x.kit_id); },
  async setAlert(user_id: string, kit_id: string, on: boolean) { const d = await db(); if (on) await d.upsert("flk_alerts", [{ user_id, kit_id }], "user_id,kit_id"); else await d.remove("flk_alerts", { eq: { user_id, kit_id } }); },
});
