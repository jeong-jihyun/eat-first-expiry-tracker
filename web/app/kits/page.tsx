import type { Metadata } from "next";
import { Catalog } from "@/components/catalog";
import { CATEGORIES } from "@/lib/kit";
export const metadata: Metadata = { title: "키트" };
export default async function KitsPage({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  const { c } = await searchParams;
  const initial = CATEGORIES.find((x) => x.id === c)?.id ?? null;
  return <div className="wrap page"><div className="title-band"><div><h1>키트</h1><p>Next.js 키트를 먼저 만들고 있습니다. 나머지 두 개는 그다음에 나옵니다.</p></div></div><Catalog key={initial ?? "all"} initial={initial} /></div>;
}
