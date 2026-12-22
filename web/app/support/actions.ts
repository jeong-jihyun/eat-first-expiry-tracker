"use server";
import { revalidatePath } from "next/cache";
import { checkText, type Errors } from "@/lib/rules";
import { db } from "@/lib/server/db";
import { currentMember } from "@/lib/server/session";
export type AskState = { errors?: Errors; values?: Record<string, string>; done?: boolean };
export async function ask(_: AskState, f: FormData): Promise<AskState> {
  const m = await currentMember(), v = Object.fromEntries(["kind", "version", "title", "body"].map((k) => [k, String(f.get(k) ?? "").trim()]));
  if (!m) return { errors: { form: "로그인이 풀렸습니다. 다시 로그인해 주세요" }, values: v };
  const errors = checkText(v, { title: ["제목을", 100], body: ["내용을", 4000] });
  if (v.version && !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v.version)) errors.version = "0.1.0처럼 숫자로 적어 주세요";
  if (Object.keys(errors).length) return { errors, values: v };
  const d = await db(), mine = await d.list<{ created_at: string }>("flk_questions", { eq: { user_id: m.id }, order: "created_at", limit: 10 }, "created_at");
  if (mine.length === 10 && Date.now() - Date.parse(mine[9].created_at) < 86400_000) return { errors: { form: "하루에 10개까지 남길 수 있습니다. 내일 다시 남겨 주세요" }, values: v };
  await d.insert("flk_questions", { user_id: m.id, kind: v.kind === "bug" ? "bug" : "question", version: v.version, title: v.title, body: v.body });
  revalidatePath("/support");
  return { done: true };
}
