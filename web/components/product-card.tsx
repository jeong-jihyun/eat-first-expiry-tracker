import Link from "next/link";
import type { Product } from "@/lib/kit";
export function ProductCard({ p }: { p: Product }) {
  return (
    <Link href={`/kits/${p.id}`} className="product">
      <span className="product-text"><span className={`badge ${p.state === "만드는 중" ? "on" : ""}`}>{p.state}</span>
        <b>{p.name}</b><span className="product-sum">{p.summary}</span><span className="pill">자세히 보기</span></span>
      <img src={p.art} width={p.artW} height={p.artH} alt="" />
    </Link>
  );
}
