import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { ProviderId } from "../core";

export type Member = { id: string; name: string; email: string | null; github: string | null; role: "buyer" | "maker" };
export interface Store {
  login(i: { provider: ProviderId; providerId: string; name: string | null; email: string | null; tokenHash: string; days: number }): Promise<void>;
  bySession(tokenHash: string): Promise<Member | null>;
  endSession(tokenHash: string): Promise<void>;
  providers(userId: string): Promise<ProviderId[]>;
  update(userId: string, p: { name: string; email: string | null; github: string | null }): Promise<void>;
  remove(userId: string): Promise<void>;
  alerts(userId: string): Promise<string[]>;
  setAlert(userId: string, kitId: string, on: boolean): Promise<void>;
}
const check = (where: string, e: { message: string } | null) => { if (e) throw new Error(`${where}: ${e.message}`); };

function supabase(): Store {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async login(i) { check("login", (await db.rpc("flk_login", { p_provider: i.provider, p_provider_id: i.providerId, p_name: i.name ?? "", p_email: i.email ?? "", p_token_hash: i.tokenHash, p_days: i.days })).error); },
    async bySession(h) {
      const { data, error } = await db.from("flk_sessions").select("flk_users(id,name,email,github,role)").eq("token_hash", h).gt("expires_at", new Date().toISOString()).maybeSingle();
      check("session", error); return (data?.flk_users as unknown as Member) ?? null;
    },
    async endSession(h) { check("logout", (await db.from("flk_sessions").delete().eq("token_hash", h)).error); },
    async providers(u) { const { data, error } = await db.from("flk_identities").select("provider").eq("user_id", u); check("providers", error); return (data ?? []).map((d) => d.provider); },
    async update(u, p) { check("update", (await db.from("flk_users").update(p).eq("id", u)).error); },
    async remove(u) { check("remove", (await db.from("flk_users").delete().eq("id", u)).error); },
    async alerts(u) { const { data, error } = await db.from("flk_alerts").select("kit_id").eq("user_id", u); check("alerts", error); return (data ?? []).map((d) => d.kit_id); },
    async setAlert(user_id, kit_id, on) { check("alert", (on ? await db.from("flk_alerts").upsert({ user_id, kit_id }, { onConflict: "user_id,kit_id" }) : await db.from("flk_alerts").delete().eq("user_id", user_id).eq("kit_id", kit_id)).error); },
  };
}
/** 자동 점검용. 서버를 끄면 사라진다. */
function memory(): Store {
  type M = { users: Map<string, Member>; ids: Map<string, string>; sessions: Map<string, string>; alerts: Map<string, Set<string>> };
  const g = globalThis as unknown as { __flk?: M }, m = (g.__flk ??= { users: new Map(), ids: new Map(), sessions: new Map(), alerts: new Map() });
  return {
    async login(i) { const k = `${i.provider}:${i.providerId}`; let u = m.ids.get(k); if (!u) { u = crypto.randomUUID(); m.ids.set(k, u); m.users.set(u, { id: u, name: i.name?.slice(0, 30) || "회원", email: i.email, github: null, role: "buyer" }); } m.sessions.set(i.tokenHash, u); },
    async bySession(h) { return m.users.get(m.sessions.get(h) ?? "") ?? null; },
    async endSession(h) { m.sessions.delete(h); },
    async providers(u) { return [...m.ids].filter(([, v]) => v === u).map(([k]) => k.split(":")[0] as ProviderId); },
    async update(u, p) { m.users.set(u, { ...m.users.get(u)!, ...p }); },
    async remove(u) { m.users.delete(u); m.alerts.delete(u); for (const [k, v] of m.ids) if (v === u) m.ids.delete(k); for (const [k, v] of m.sessions) if (v === u) m.sessions.delete(k); },
    async alerts(u) { return [...(m.alerts.get(u) ?? [])]; },
    async setAlert(u, k, on) { const s = m.alerts.get(u) ?? new Set(); if (on) s.add(k); else s.delete(k); m.alerts.set(u, s); },
  };
}
const useMemory = () => process.env.STORE === "memory" && !process.env.VERCEL;
export const storeReady = () => useMemory() || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
let cached: Store | undefined;
export const store = () => (cached ??= useMemory() ? memory() : supabase());
