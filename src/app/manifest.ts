import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Phool Power", short_name: "Phool Power", description: "The working book for Phool Power, florist.",
    id: "/", start_url: "/", scope: "/", display: "standalone", background_color: "#faf8f1", theme_color: "#315b45", lang: "en-IN", categories: ["business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New sale", url: "/sales/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Record a purchase", url: "/purchases/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
