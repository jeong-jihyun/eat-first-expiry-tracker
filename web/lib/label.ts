import type { Info } from "./product.ts";
/** 사진에서 읽은 글씨 한 줄. x 는 왼쪽 끝, y 는 가운데 */
export type Line = { x: number; y: number; w: number; h: number; text: string; conf: number };
export type Label = { name: string; info: Info; /** 이름을 못 찾았을 때 고를 수 있는 큰 글씨 */ guess: string[] };

const gap = (s: string) => [...s].join("\\s*");
// 화장품, 물티슈, 세제 같은 생활용품은 표시하는 말이 다르다
const NAME = `(?:${["제품명칭", "제품의명칭", "화장품의명칭", "제품명", "상품명", "품명"].map(gap).join("|")})`, KIND = `(?:${gap("식품")}\\s*의?\\s*${gap("유형")}|${gap("제품유형")}|${gap("화장품유형")})`, PARTS = `(?:${gap("원재료")}\\s*명?\\s*(?:및\\s*함량)?|${gap("전성분")}|${gap("주성분")})`, MAKER = [`${gap("제조업소")}`, gap("제조원"), gap("제조판매원"), gap("제조사"), `(?:${gap("화장품")}\\s*)?${gap("책임판매업자")}`, gap("제조업자"), gap("제조자"), gap("업소명"), gap("수입판매업소"), gap("수입원"), gap("판매원")];
const OTHER = ["내용량", "소비기한", "유통기한", "소분업소", "소재지", "포장재질", "용기재질", "품목보고", "보관방법", "영양정보", "영양성분", "반품", "교환", "고객상담", "소비자상담", "주의사항", "원산지", "직사광선", "본제품", "이제품", "알레르기", "부정", "제조연월일", "제조번호", "사용기한", "사용기간", "사용방법", "사용법", "용도", "제조국", "수량", "규격", "신고번호"].map(gap);
const KEY = new RegExp([NAME, KIND, PARTS, ...MAKER, ...OTHER].join("|")), EDGE = /^[\s|[\]\\/:;·•*.,\-_'"]+|[\s|[\\/:;·•*,\-_'"]+$/g;
const clean = (s: string) => s.replace(EDGE, "").replace(/\s+/g, " ");
const row = (a: Line, b: Line) => Math.abs(a.y - b.y) < Math.max(a.h, b.h) * 0.6;
const stop = (s: string) => { const m = s.search(KEY); return m < 0 ? s : s.slice(0, m); };

/** 표나 줄에서 '제품명' 같은 이름표를 찾아 그 옆의 글을 가져온다 */
function field(all: Line[], key: string): string {
  const re = new RegExp(`(?:^|[\\s|[\\]\\\\/·•*,.)])(?:${key})`);
  for (const a of all) {
    const m = re.exec(a.text); if (!m) continue;
    const rest = clean(stop(a.text.slice(m.index + m[0].length))); if (rest.length > 1) return rest;
    const next = all.filter((b) => b !== a && row(a, b) && b.x > a.x + a.w * 0.6).sort((p, q) => p.x - q.x)[0];
    if (next) { const t = clean(stop(next.text.replace(EDGE, ""))); if (t.length > 1) return t; }
  }
  return "";
}
const open = (s: string) => (s.match(/[([]/g)?.length ?? 0) > (s.match(/[)\]]/g)?.length ?? 0);
const more = (s: string) => /[,(+]\s*$/.test(s) || open(s);
/** 원재료는 여러 줄에 걸쳐 있다. 왼쪽 끝이 맞는 위아래 줄을 이어 붙인다 */
function parts(all: Line[]): string {
  const re = new RegExp(PARTS), a = all.find((l) => re.test(l.text)); if (!a) return "";
  const m = re.exec(a.text)!, rest = a.text.slice(m.index + m[0].length).replace(EDGE, ""), inline = rest.length > 3;
  const first = inline ? { ...a, text: rest } : all.filter((b) => b !== a && Math.abs(b.y - a.y) < Math.max(a.h, b.h) * 0.9 && b.x > a.x + a.w * 0.6).sort((p, q) => Math.abs(p.y - a.y) - Math.abs(q.y - a.y) || p.x - q.x)[0];
  if (!first) return "";
  const near = (from: Line, way: 1 | -1) => all.filter((b) => b !== a && b !== from && (b.y - from.y) * way > from.h * 0.4 && (b.y - from.y) * way < from.h * 2 && Math.abs(b.x - first.x) < first.h * 1.5 && b.w > first.h).sort((p, q) => (p.y - q.y) * way)[0];
  const got = [first.text]; let up: Line | undefined = inline ? undefined : near(first, -1), down: Line = first;
  while (up && !KEY.test(up.text) && more(up.text) && got.length < 20) { got.unshift(up.text); up = near(up, -1); }
  while (got.length < 20) { const b = near(down, 1); if (!b) break; const t = stop(b.text), full = t === b.text; if (!t.trim() || /^\s*[·•*※]/.test(b.text) || !(more(got.join("")) || full && b.w > first.w * 0.25 && /[,)]/.test(t))) break; got.push(t); down = b; if (!full) break; }
  return got.join(" ").replace(/[|\\[\]]/g, " ").replace(/\s+/g, " ").trim();
}
const NUM = "([\\d0Oo][\\d0Oo.,]*)";
const num = (s: string) => s.replace(/[Oo]/g, "0").replace(/[.,]$/, "");
function food(all: Line[]): string {
  const text = [...all].sort((a, b) => a.y - b.y || a.x - b.x).map((l) => l.text).join(" | "), out: string[] = [];
  // 총량의 열량이 아니라, 영양성분 줄에서 가장 가까운 열량을 쓴다 (예: 1통(34g)당 80kcal)
  const base = all.find((l) => new RegExp(`${gap("나트륨")}|${gap("탄수화물")}`).test(l.text))?.y ?? 0;
  const kcal = all.flatMap((l) => [...l.text.matchAll(new RegExp(`((?:[\\d]+[가-힣]{1,2}\\s*)?(?:\\([^()]{1,12}\\)|\\d+\\s*g|\\d+\\s*ml)?\\s*당)?\\s*${NUM}\\s*kcal(?!\\s*기준)`, "gi"))].map((m) => ({ y: Math.abs(l.y - base), v: num(m[2]), t: `${(m[1] ?? "").trim()} ${num(m[2])}kcal`.trim() }))).filter((x) => !/^2,?000$/.test(x.v)).sort((p, q) => p.y - q.y)[0]; if (kcal) out.push(kcal.t);
  for (const [k, u] of [["나트륨", "mg"], ["탄수화물", "g"], ["당류", "g"], ["지방", "g"], ["단백질", "g"]]) { const m = new RegExp(`(^|[^가-힣])${gap(k)}\\s*${NUM}\\s*${u}(?![a-z])`).exec(text); if (m) out.push(`${k} ${num(m[2])}${u}`); }
  return out.length > 1 || kcal ? out.join(", ") : "";
}
export function readLabel(all: Line[], split: (s: string) => string[]): Label {
  const name = field(all, NAME).replace(/\s*[([][^)\]]*(첨가|함유|함량)[^)\]]*[)\]]?/g, "").trim().slice(0, 40);
  let maker = ""; for (const k of MAKER) if ((maker = field(all, k))) break;
  const kind = field(all, KIND).replace(/\s*[([].*$/, "").slice(0, 40);
  const mid = all.map((l) => l.h).sort((a, b) => a - b)[all.length >> 1] ?? 0;
  const guess = [...new Set(all.filter((l) => l.conf > 0.8 && (l.text.match(/[가-힣]/g)?.length ?? 0) > 1 && l.h > mid * 1.8 && l.text.length < 24 && !/[.,!?:;]/.test(l.text) && !KEY.test(l.text)).sort((a, b) => b.h - a.h).map((l) => clean(l.text)))].slice(0, 6);
  return { name: /[가-힣A-Za-z]{2}/.test(name) ? name : "", info: { maker: maker.slice(0, 40), kind, keep: "", parts: split(parts(all)), food: food(all) }, guess };
}
