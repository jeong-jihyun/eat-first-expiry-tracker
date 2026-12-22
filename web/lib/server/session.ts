import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import type { ProviderId } from "../core";
import { readyProviders } from "./oauth";
import { store, storeReady } from "./store";

const COOKIE = "flk_session", DAYS = 30;
const hash = (t: string) => createHash("sha256").update(t).digest("hex"); // DB에는 원래 값을 남기지 않는다
export const token = () => randomBytes(32).toString("base64url");
export const loginOptions = () => (storeReady() ? readyProviders() : []);

export async function startSession(p: { provider: ProviderId; providerId: string; name: string | null; email: string | null }) {
  const t = token();
  await store().login({ ...p, tokenHash: hash(t), days: DAYS });
  (await cookies()).set(COOKIE, t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
}
export const currentMember = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  return t && storeReady() ? store().bySession(hash(t)) : null;
});
export async function endSession() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (t && storeReady()) await store().endSession(hash(t));
}
