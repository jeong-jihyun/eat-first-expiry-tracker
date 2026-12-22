/** 이름으로 그림과 둘 자리를 고른다 */
export const COMMON = ["우유", "두부", "달걀", "고기", "빵", "요거트", "채소", "만두", "음료", "화장품"];
const WORDS: [RegExp, string][] = [
  [/우유|치즈|버터/, "우유"], [/두부|(?<!어)묵/, "두부"], [/달걀|계란/, "달걀"],
  [/고기|삼겹|불고기|햄|소시지|베이컨|닭|돼지|목살/, "고기"], [/빵|케이크|베이글/, "빵"], [/요거트|요구르트/, "요거트"],
  [/채소|시금치|상추|배추|콩나물|파|버섯|나물/, "채소"], [/만두/, "만두"], [/음료|주스|콜라|사이다|커피/, "음료"], [/화장품|선크림|로션|크림$/, "화장품"],
];
/** '고기만두'처럼 두 낱말이 들어 있으면 뒤에 오는 것을 따른다 */
export const kindOf = (name: string) =>
  COMMON.filter((k) => name.includes(k)).sort((a, b) => name.lastIndexOf(b) - name.lastIndexOf(a))[0]
  ?? WORDS.find(([re]) => re.test(name))?.[1] ?? "그밖";
export const PLACES = ["냉장", "냉동", "실온"];
export function usualPlace(name: string): string | null {
  if (/냉동|만두|아이스크림|얼음/.test(name)) return "냉동";
  const k = kindOf(name);
  if (/라면|과자|쌀|통조림|참치캔|김$/.test(name) || k === "빵" || k === "화장품") return "실온";
  return name && k !== "그밖" ? "냉장" : null;
}
