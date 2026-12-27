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
