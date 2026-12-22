"use client";
import { useEffect, useState } from "react";
import { PROVIDER_NAME, type ProviderId } from "@/lib/core";
/** 누르자마자 반응을 보여 준다. 뒤로 가기로 돌아오면 원래대로 되돌린다. */
export function SnsButtons({ options, next }: { options: ProviderId[]; next: string }) {
  const [going, setGoing] = useState<ProviderId | null>(null);
  useEffect(() => { const reset = () => setGoing(null); addEventListener("pageshow", reset); return () => removeEventListener("pageshow", reset); }, []);
  return <>{options.map((p) => <a key={p} className={`btn sns sns-${p}`} aria-busy={going === p} data-off={(going && going !== p) || undefined} onClick={(e) => { if (going) e.preventDefault(); else setGoing(p); }} href={`/api/auth/${p}/start?next=${encodeURIComponent(next)}`}>{going === p ? `${PROVIDER_NAME[p]}로 이동하는 중` : `${PROVIDER_NAME[p]}로 계속하기`}</a>)}</>;
}
