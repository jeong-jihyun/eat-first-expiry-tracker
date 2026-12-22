import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { ART_DEFS } from "@/lib/food-art";

export const metadata: Metadata = {
  title: "먼저 먹자",
  description: "음식의 소비기한을 적어 두면 먼저 먹을 것부터 보여 주는 앱",
  appleWebApp: { capable: true, title: "먼저 먹자", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#2f6bf0" }, { media: "(prefers-color-scheme: dark)", color: "#10151d" }] };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko"><body>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs dangerouslySetInnerHTML={{ __html: ART_DEFS }} /></svg>
      {children}
    </body></html>
  );
}
