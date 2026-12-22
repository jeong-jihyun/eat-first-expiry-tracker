import "server-only";
import { notFound } from "next/navigation";
import { salesOpen } from "./payments.ts";
import { currentMember } from "./session";
import type { Member } from "./store.ts";
/** 관리 화면과 관리 기능은 모두 이 확인을 거친다. 제작자가 아니면 화면이 있다는 것도 알리지 않는다. */
export async function requireMaker(): Promise<Member> { const m = await currentMember(); if (m?.role !== "maker") notFound(); return m; }
/** 판매 전에는 제작자만 시험 구매를 할 수 있다. 연습 결제로 키트를 공짜로 받는 일을 막는다. */
export const canBuy = (m: Member | null) => Boolean(m && (salesOpen() || m.role === "maker"));
