import type { Metadata } from "next";
import { LoginForm } from "./form";
import { safeNext } from "@/lib/utils";
import { Logo } from "@/components/shell/logo";
export const metadata: Metadata = { title: "Sign in" };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return (
    <main className="grid min-h-dvh place-items-center bg-surface-low p-4">
      <div className="w-full max-w-sm rounded-2xl bg-surface p-8 shadow-sm">
        <div className="mb-8 flex items-center gap-3">
          <Logo />
          <div><p className="title-lg leading-none">launchback</p><p className="body-sm text-on-surface-variant">Creator CRM</p></div>
        </div>
        <LoginForm next={next} />
      </div>
    </main>
  );
}
