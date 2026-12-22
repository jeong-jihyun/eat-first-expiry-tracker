import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "먼저 먹자", short_name: "먼저 먹자", description: "먼저 먹을 음식부터 보여 주는 소비기한 앱", lang: "ko",
    start_url: "/", display: "standalone", background_color: "#f8faff", theme_color: "#2f6bf0",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
