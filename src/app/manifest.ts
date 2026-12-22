import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PantryChef", short_name: "PantryChef", description: "Know what you have. Discover what you can cook.",
    id: "/", start_url: "/", display: "standalone", background_color: "#f5efe3", theme_color: "#f5efe3", categories: ["food", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "What can I cook today?", url: "/discover?go=1" }, { name: "Shopping list", url: "/shopping" }],
  };
}
