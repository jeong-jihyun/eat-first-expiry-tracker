import { CHECKED_AT, CHECKS, KIT_VERSION } from "@/lib/kit";
export function Checks() {
  return (
    <div><ul className="checks">
      {CHECKS.map((c) => <li key={c.name}><div><b>{c.name}</b><span>{c.rule}</span></div><span className={`state s-${c.state}`}>{c.state}</span></li>)}
    </ul><p className="hint checked">{KIT_VERSION} 버전, {CHECKED_AT} 검사</p></div>
  );
}
