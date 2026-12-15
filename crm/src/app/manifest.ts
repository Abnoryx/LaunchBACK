import type { MetadataRoute } from "next";

/** Lets the app be installed on a phone or desktop ("Add to Home Screen" / "Install app"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "launchback",
    short_name: "launchback",
    description: "Shadow Op creator CRM",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6faf8",
    theme_color: "#005e53",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Leads", url: "/leads" },
      { name: "Payments", url: "/payments" },
      { name: "Follow-ups", url: "/follow-ups" },
    ],
  };
}
