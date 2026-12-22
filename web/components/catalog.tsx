"use client";
import { useState } from "react";
import { CATEGORIES, PRODUCTS, type Category } from "@/lib/kit";
import { ProductCard } from "./product-card";
import { Icon } from "./icons";

export function Catalog({ initial }: { initial: Category | null }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | null>(initial);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = PRODUCTS.filter((p) => (!cat || p.categories.includes(cat)) && words.every((w) =>
    `${p.name} ${p.summary} ${p.categories.map((c) => CATEGORIES.find((x) => x.id === c)!.name).join(" ")}`.toLowerCase().includes(w)));
  return (
    <div>
      <div className="finder">
        <label className="search"><Icon name="search" size={20} /><span className="sr">키트 검색</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="키트 검색 (예: 로그인)" /></label>
        <div className="chips" role="group" aria-label="키트 종류">
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>전체</button>
          {CATEGORIES.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>)}
        </div>
      </div>
      <p className="count" role="status">{list.length}개 키트</p>
      {list.length ? <div className="products">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div> : (
        <div className="empty"><img src="/art/empty-folder.webp" width={154} height={126} alt="" /><p><b>찾는 키트가 없습니다.</b></p><p>다른 말로 검색하거나 전체 목록을 보세요.</p>
          <button type="button" className="btn ghost" onClick={() => { setQ(""); setCat(null); }}>전체 보기</button></div>
      )}
    </div>
  );
}
