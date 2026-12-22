import { day } from "@/lib/rules";
import type { Notice } from "@/lib/server/notices";
export function Notices({ list }: { list: Notice[] }) {
  if (!list.length) return null;
  return <section className="box"><h2>소식</h2><div className="folds">{list.map((n) => <details key={n.id} open={n.security}><summary><span><b>{n.title}</b><small>{day(n.created_at)}{n.version && `, ${n.version} 버전`}</small></span>{n.security && <em className="state s-실패">보안</em>}</summary><p className="pre">{n.body}</p></details>)}</div></section>;
}
