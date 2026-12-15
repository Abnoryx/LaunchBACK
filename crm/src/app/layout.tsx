import type { Metadata, Viewport } from "next";
import { Roboto_Flex } from "next/font/google";
import "./globals.css";

const font = Roboto_Flex({ subsets: ["latin"], variable: "--font-roboto-flex", display: "swap" });

export const metadata: Metadata = { title: { default: "launchback", template: "%s · launchback" }, description: "Shadow Op creator CRM",
  icons: { apple: "/icons/apple-touch-icon.png" }, appleWebApp: { capable: true, title: "launchback", statusBarStyle: "default" } };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6faf8" }, { media: "(prefers-color-scheme: dark)", color: "#101413" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={font.variable}><body className="min-h-dvh font-sans antialiased">{children}</body></html>;
}
