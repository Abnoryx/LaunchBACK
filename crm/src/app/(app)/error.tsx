"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

/** A screen that fails to load keeps the menu and offers a retry, instead of the browser's blank error page. */
export default function ScreenError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-[960px] pt-8">
      <EmptyState icon={<TriangleAlert className="size-7" />} title="This screen didn't load"
        body="Your data is safe. It's usually a dropped connection, so trying again normally works."
        action={<Button variant="tonal" disabled={pending} onClick={() => start(() => { router.refresh(); reset(); })}>{pending ? "Trying…" : "Try again"}</Button>} />
    </div>
  );
}
