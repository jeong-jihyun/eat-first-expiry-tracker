import type { Metadata } from "next";
import Link from "next/link";
import { LICENSES, LICENSE_ROWS } from "@/lib/kit";

export const metadata: Metadata = { title: "라이선스" };

const FAQ = [
  ["개인 라이선스로 돈을 버는 서비스를 만들어도 되나요?", "됩니다. 개인 라이선스는 프로젝트 수가 1개로 정해져 있을 뿐, 그 서비스로 수익을 내도 됩니다."],
  ["결제 키도 함께 주나요?", "아니요. 토스페이먼츠와 Supabase 키는 직접 발급받아 환경변수에 넣습니다. 처음에는 테스트 키로 시작합니다."],
  ["키트 안의 오픈소스는 어떻게 되나요?", "각 라이브러리의 원래 라이선스를 따릅니다. 목록은 키트에 든 고지 파일에서 볼 수 있습니다."],
];

export default function LicensePage() {
  return (
    <div className="wrap page">
      <div className="title-band"><div><h1>라이선스</h1><p>만들 프로젝트가 하나면 개인, 여러 개면 팀을 고르세요. 아래 조건은 초안이며 판매 전에 확정합니다.</p></div></div>
      <div className="lic-table"><table>
        <caption className="sr">개인과 팀 라이선스 비교</caption>
        <thead><tr><td />{LICENSES.map((l) => <th key={l.id} scope="col"><b>{l.name}</b><span>{l.who}</span></th>)}</tr></thead>
        <tbody>{LICENSE_ROWS.map((r, i) => <tr key={r}><th scope="row">{r}</th>{LICENSES.map((l) => <td key={l.id}>{l.rows[i]}</td>)}</tr>)}</tbody>
      </table></div>
      <section className="faq"><h2>자주 묻는 질문</h2>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      <Link href="/kits/nextjs" className="btn fit">키트 살펴보기</Link>
    </div>
  );
}
