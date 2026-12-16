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
    // Android: launchback shows up in the share sheet; the service worker hands the screenshot to /share
    share_target: { action: "/share-target", method: "POST", enctype: "multipart/form-data", params: { title: "title", text: "text", url: "url", files: [{ name: "image", accept: ["image/*"] }] } },
    shortcuts: [
      { name: "Leads", url: "/leads" },
      { name: "Payments", url: "/payments" },
      { name: "Follow-ups", url: "/follow-ups" },
      { name: "Log a DM screenshot", url: "/share" },
    ],
  };
}
