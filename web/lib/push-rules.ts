export type Device = { endpoint: string; p256dh: string; auth: string };
// 알림을 실제로 전해 주는 곳(구글, 애플, 모질라, 마이크로소프트)의 주소만 받는다
const HOSTS = [/^fcm\.googleapis\.com$/, /^(?:[\w-]+\.)*push\.apple\.com$/, /^(?:[\w-]+\.)*push\.services\.mozilla\.com$/, /^(?:[\w-]+\.)*notify\.windows\.com$/];
export const okEndpoint = (s: unknown): s is string => {
  if (typeof s !== "string" || s.length > 1000) return false;
  try { const u = new URL(s); return u.protocol === "https:" && !u.port && !u.username && HOSTS.some((h) => h.test(u.hostname)); } catch { return false; }
};
export function readDevice(x: any): Device | null {
  const { p256dh, auth } = x?.keys ?? {};
  return okEndpoint(x?.endpoint) && /^[\w-]{80,100}=*$/.test(p256dh) && /^[\w-]{16,40}=*$/.test(auth) ? { endpoint: x.endpoint, p256dh, auth } : null;
}
export const readDays = (x: unknown): string[] | null => Array.isArray(x) && x.length <= 400 && x.every((d) => typeof d === "string" && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d) ? [...new Set(x as string[])] : null;
/** 한국 시각의 날짜와 시 */
export const korea = (t = Date.now()) => { const d = new Date(t + 9 * 36e5).toISOString(); return { day: d.slice(0, 10), hour: +d.slice(11, 13) }; };
