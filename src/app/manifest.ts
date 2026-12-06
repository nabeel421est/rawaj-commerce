import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rawaj | رواج", short_name: "Rawaj", start_url: "/ar", display: "standalone", background_color: "#11151c", theme_color: "#d48a15", dir: "rtl", lang: "ar",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
