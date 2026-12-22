import { CHECKS } from "@/lib/kit";
export function Checks() {
  return (
    <ul className="checks">
      {CHECKS.map((c) => <li key={c.name}><div><b>{c.name}</b><span>{c.rule}</span></div><span className={`state s-${c.state}`}>{c.state}</span></li>)}
    </ul>
  );
}
