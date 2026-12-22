"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkProfile, cleanGithub, type ProfileInput } from "@/lib/core";
import { PRODUCTS } from "@/lib/kit";
import { currentMember, endSession } from "@/lib/server/session";
import { store } from "@/lib/server/store";
export type ProfileState = { errors?: ReturnType<typeof checkProfile>; values?: ProfileInput; done?: boolean };
const text = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v.trim() : ""; };

export async function saveProfile(_: ProfileState, f: FormData): Promise<ProfileState> {
  const m = await currentMember();
  if (!m) redirect("/me");
  const values = { name: text(f, "name"), email: text(f, "email").toLowerCase(), github: cleanGithub(text(f, "github")) };
  const errors = checkProfile(values);
  if (Object.keys(errors).length) return { errors, values };
  await store().update(m.id, { name: values.name, email: values.email || null, github: values.github || null });
  revalidatePath("/me");
  return { done: true, values };
}
export async function logout() { await endSession(); redirect("/me"); }
export async function leave(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const m = await currentMember();
  if (!m) redirect("/me");
  if (text(f, "confirm") !== "탈퇴") return { error: "'탈퇴'라고 입력해 주세요" };
  await store().remove(m.id);
  await endSession();
  redirect("/me?left=1");
}
export async function setAlert(kitId: string, on: boolean): Promise<{ ok: boolean }> {
  const m = await currentMember();
  if (!m || !PRODUCTS.some((p) => p.id === kitId)) return { ok: false };
  await store().setAlert(m.id, kitId, on === true);
  revalidatePath("/me");
  return { ok: true };
}
