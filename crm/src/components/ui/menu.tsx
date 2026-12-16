"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
export const Menu = M.Root;
export const MenuTrigger = M.Trigger;
export function MenuContent({ children, align = "end" }: { children: React.ReactNode; align?: "start" | "end" }) {
  return <M.Portal><M.Content align={align} sideOffset={6} className="menu-content z-50 min-w-48 rounded-md bg-surface-container py-2 shadow-lg">{children}</M.Content></M.Portal>;
}
export function MenuItem({ className, ...p }: M.DropdownMenuItemProps) {
  return <M.Item {...p} className={cn("flex h-11 cursor-pointer items-center gap-3 px-4 text-sm outline-none data-[highlighted]:bg-on-surface/10 data-[disabled]:opacity-40", className)} />;
}
export const MenuLabel = ({ children }: { children: React.ReactNode }) => <M.Label className="px-4 py-1 label-md text-on-surface-variant">{children}</M.Label>;
export const MenuSeparator = () => <M.Separator className="my-1 h-px bg-outline-variant" />;
