import { iso, shift, today } from "./dates.ts";
import { dueDate, type Box } from "./store.ts";
/** 알림을 보낼 날짜들. 먹을 날에서 고른 날수를 뺀 날 가운데 오늘부터 */
export function reminderDays(b: Box): string[] {
  const now = iso(today());
  return [...new Set(b.foods.flatMap((f) => b.remind.map((n) => shift(dueDate(f), -n))))].filter((d) => d >= now).sort().slice(0, 400);
}
