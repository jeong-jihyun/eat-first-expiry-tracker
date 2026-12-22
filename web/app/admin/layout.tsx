import type { Metadata } from "next";
import { AdminTabs } from "@/components/admin";
import { requireMaker } from "@/lib/server/guard";
export const metadata: Metadata = { title: "관리" };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireMaker();
  return <div className="wrap page admin"><AdminTabs />{children}</div>;
}
