/** 공공자료에서 찾은 제품 정보. 없는 칸은 빈 글이다 */
export type Info = { maker: string; kind: string; keep: string; parts: string[]; /** 영양정보 (포장 사진에서만) */ food?: string };

/** 원재료 줄을 순서대로 잇는다. 한 줄에 쉼표로 여러 개가 들어 있기도 하다. 괄호 안의 쉼표는 나누지 않는다 */
export function readParts(rows: { RAWMTRL_NM?: string; RAWMTRL_ORDNO?: string }[]): string[] {
  const out = [...rows].sort((a, b) => (Number(a.RAWMTRL_ORDNO) || 0) - (Number(b.RAWMTRL_ORDNO) || 0)).flatMap((r) => {
    const list = [""]; let deep = 0;
    for (const c of r.RAWMTRL_NM ?? "") { if ("([{".includes(c)) deep++; else if (")]}".includes(c)) deep = Math.max(0, deep - 1); if (c === "," && !deep) list.push(""); else list[list.length - 1] += c; }
    return list.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  });
  return [...new Set(out)].slice(0, 100);
}
export const splitParts = (s: string) => readParts([{ RAWMTRL_NM: s }]);

/** 세계 공통 바코드인지 본다. 마지막 숫자가 맞아야 하고, 2나 02로 시작하는 것은 가게마다 뜻이 달라 함께 쓰지 않는다 */
export function okCode(c: string): boolean {
  if (!/^\d{13}$/.test(c) || /^(2|02|04)/.test(c)) return false;
  const sum = [...c.slice(0, 12)].reduce((s, d, i) => s + +d * (i % 2 ? 3 : 1), 0); return (10 - (sum % 10)) % 10 === +c[12];
}
/** 저장해 달라고 받은 제품에서 모양이 맞는 것만 고른다 */
export function readSaid(x: any): { code: string; name: string; info: Partial<Info> } | null {
  const t = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
  const code = t(x?.code, 13), name = t(x?.name, 40);
  if (!okCode(code) || !/[가-힣A-Za-z]{2}/.test(name) || /https?:|www\.|@|\d{3}[- ]?\d{3,4}[- ]?\d{4}/i.test(name)) return null;
  const i = x.info ?? {}, info: Partial<Info> = {}, parts = Array.isArray(i.parts) ? i.parts.map((p: unknown) => t(p, 60)).filter(Boolean).slice(0, 60) : [];
  for (const k of ["maker", "kind", "food"] as const) { const v = t(i[k], k === "food" ? 160 : 40); if (v) info[k] = v; }
  if (parts.length) info.parts = parts;
  return { code, name, info };
}
