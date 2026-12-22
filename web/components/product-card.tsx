import Link from "next/link";
import type { Product } from "@/lib/kit";
import { Mini } from "./mini";
export function ProductCard({ p }: { p: Product }) {
  return (
    <Link href={`/kits/${p.id}`} className="product">
      <span className="product-text"><span className={`badge ${p.state === "만드는 중" ? "on" : ""}`}>{p.state}</span>
        <b>{p.name}</b><span className="product-sum">{p.summary}</span><span className="pill">자세히 보기</span></span>
      <span className={`art art-${p.id}`}><Mini kind={p.id} /></span>
    </Link>
  );
}
