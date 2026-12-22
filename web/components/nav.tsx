"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

const ITEMS = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/kits", label: "키트", icon: "kit" },
  { href: "/license", label: "라이선스", icon: "license" },
  { href: "/library", label: "내 구매", icon: "library" },
  { href: "/me", label: "마이", icon: "user" },
];

export function Nav({ place }: { place: "top" | "bottom" }) {
  const path = usePathname();
  return (
    <nav className={place === "top" ? "topnav" : "tabbar"} aria-label={place === "top" ? "주 메뉴" : "하단 메뉴"}>
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} aria-current={(path === i.href || (i.href !== "/" && path.startsWith(i.href + "/"))) ? "page" : undefined}>
          {place === "bottom" && <span className="tabicon"><Icon name={i.icon} /></span>}
          <span>{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
