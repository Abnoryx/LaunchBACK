import { Sun, LayoutDashboard, Users, Columns3, Handshake, Wallet, BellRing, Sparkles, Settings, ImageUp, Phone, MessagesSquare, Megaphone, CalendarDays, Workflow, ClipboardList } from "lucide-react";
export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, mobile: true },
  { href: "/today", label: "Today", icon: Sun },
  { href: "/leads", label: "Leads", icon: Users, count: "leads", mobile: true },
  { href: "/pipeline", label: "Pipeline", icon: Columns3, mobile: true },
  { href: "/deals", label: "Deals", icon: Handshake },
  { href: "/payments", label: "Payments", icon: Wallet, mobile: true },
  { href: "/conversations", label: "Conversations", icon: MessagesSquare, count: "unread" },
  { href: "/follow-ups", label: "Follow-ups", icon: BellRing, count: "due" },
  { href: "/share", label: "DM screenshot", icon: ImageUp },
  { href: "/automations", label: "Automations", icon: Workflow },
  { href: "/forms", label: "Forms", icon: ClipboardList },
  { href: "/ai", label: "Ask AI", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;
export const LATER = [
  { label: "Calls", icon: Phone }, { label: "Ads", icon: Megaphone },
  { label: "Events", icon: CalendarDays },
] as const;
