"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertButton } from "./alert-button";
import { LICENSES } from "@/lib/kit";

export function LicensePicker() {
  const [id, setId] = useState<string>("solo");
  const cur = LICENSES.find((l) => l.id === id)!;
  return (
    <aside className="buy card" aria-label="라이선스 고르기">
      <h2>라이선스 고르기</h2>
      <fieldset><legend className="sr">라이선스 종류</legend>
        {LICENSES.map((l) => (
          <label key={l.id} className="pick"><input type="radio" name="license" value={l.id} checked={id === l.id} onChange={() => setId(l.id)} />
            <span><b>{l.name}</b><span>{l.scope}</span></span></label>
        ))}
      </fieldset>
      <dl className="scr-sum"><div><dt>고른 라이선스</dt><dd>{cur.name}</dd></div><div><dt>가격</dt><dd><b>출시 전에 공개</b></dd></div></dl>
      <AlertButton kitId="nextjs" />
      <p className="hint">아직 판매 전입니다. 가격과 조건을 정한 뒤 판매를 시작합니다. <Link href="/license">라이선스 비교 보기</Link></p>
    </aside>
  );
}
