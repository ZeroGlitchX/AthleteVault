import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AthleteVault",
    short_name: "AthleteVault",
    description: "Youth basketball coaching intelligence platform",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#eef2f7",
    theme_color: "#111318",
    orientation: "any",
    categories: ["sports", "productivity"],
    icons: [
      {
        src: "/icons/athletevault.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any"
      },
      {
        src: "/icons/athletevault-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      }
    ]
  };
}
