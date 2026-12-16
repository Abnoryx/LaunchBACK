"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { createPortalLink, revokePortalLink } from "@/app/(app)/leads/actions";

/** Make, replace or turn off the creator's private read-only page. The link is shown once. */
export function PortalLink({ creatorId, active }: { creatorId: string; active: boolean }) {
  // own busy flag (not a transition), so the buttons come back as soon as the action answers
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const run = async (fn: () => Promise<void>) => { setPending(true); try { await fn(); } finally { setPending(false); router.refresh(); } };
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <p className="body-sm text-on-surface-variant">A private page where this creator sees their own sales, your share, sent statements and their launch checklist. Anyone with the link can open it, so send it only to them.</p>
      {url && (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-secondary-container px-3 py-2 text-on-secondary-container">
          <p className="body-sm font-semibold">Copy the link now. It won&apos;t be shown again.</p>
          <span className="flex min-w-0 items-center gap-1"><code className="min-w-0 flex-1 truncate font-mono text-xs">{url}</code>
            <IconButton label="Copy creator page link" onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {})}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</IconButton></span>
        </div>
      )}
      {!url && active && <p className="body-sm">Their page is on.</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="tonal" disabled={pending} onClick={() => run(async () => { const r = await createPortalLink(creatorId); if (r.error) setErr(r.error); else { setErr(null); setCopied(false); setUrl(r.url ?? null); } })}>{active || url ? "Make a new link" : "Create link"}</Button>
        {(active || url) && <Button size="sm" variant="text" className="text-error" disabled={pending} onClick={() => run(async () => { const r = await revokePortalLink(creatorId); if (r.error) setErr(r.error); else { setErr(null); setUrl(null); } })}>Turn off</Button>}
      </div>
      <FormError message={err} />
    </div>
  );
}
