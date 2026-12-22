export type News = { title: string; url: string; source: string; date: string };
type Source = { name: string; feed: string; host: string; /** 이 기관은 한국 시각을 GMT 로 적는다 */ korean?: boolean };
export const SOURCES: Source[] = [
  { name: "식품의약품안전처", feed: "https://www.mfds.go.kr/www/rss/brd.do?brdId=ntc0021", host: "www.mfds.go.kr" },
  { name: "보건복지부", feed: "https://www.mohw.go.kr/rss/board.es?mid=a10503000000&bid=0027", host: "www.mohw.go.kr", korean: true },
];
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (s: string) => s.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) => {
  if (e[0] !== "#") return ENT[e] ?? m;
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : "";
}).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => text(x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i"))?.[1] ?? "");

export function parseFeed(xml: string, s: Source): News[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].flatMap(([x]) => {
    const title = tag(x, "title").replace(/^\[?(보도참고|보도자료|보도설명|참고)\]?\s*/, "").replace(/(\S)[？?](?=의료기기)/g, "$1·");
    const t = Date.parse(tag(x, "pubDate") || tag(x, "dc:date"));
    let url: URL; try { url = new URL(tag(x, "link")); } catch { return []; }
    if (!title || Number.isNaN(t) || url.hostname !== s.host || !/^https?:$/.test(url.protocol)) return [];
    url.protocol = "https:";
    return [{ title, url: url.href, source: s.name, date: new Date(t + (s.korean ? 0 : 9 * 36e5)).toISOString().slice(0, 10) }];
  });
}
const GOOD = /식중독|노로|먹|섭취|식품|식단|급식|영양|나트륨|당류|건강|질환|질병|감염|독감|인플루엔자|예방|백신|접종|검진|비만|당뇨|혈당|혈압|금연|흡연|음주|회수|부적합|위생|의약품|폐암|암 |치매|수면|한파|폭염|겨울철|여름철|어린이|어르신/;
const DULL = /봉사|협약|간담회|사칭|업계|채용|수출|글로벌|산업|사업화|규제|심의위|위원회|설명회|인사발령|개소식|시상|공모|포럼|성과|차관|장관|국제|회의|예산|보험료율|유망기술/;
/** 생활에 쓸모 있는 소식을 앞에, 기관 행사 소식은 뺀다 */
export function pick(all: News[], n = 5): News[] {
  const seen = new Set<string>();
  const ok = all.filter((x) => !DULL.test(x.title) && !seen.has(x.title) && seen.add(x.title)).sort((a, b) => b.date.localeCompare(a.date));
  const good = ok.filter((x) => GOOD.test(x.title));
  return [...good, ...(good.length < 3 ? ok.filter((x) => !GOOD.test(x.title)) : [])].slice(0, n);
}
