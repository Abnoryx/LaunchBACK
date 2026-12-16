import { UserPlus, Send, MessageCircle, ArrowRightLeft, Trophy, DollarSign, CheckCircle2, RotateCcw, Wallet, Receipt, AlertTriangle, Circle, Download, KeyRound, Zap, Handshake, Rocket, ClipboardList, StickyNote, FileText, RefreshCw, PhoneCall } from "lucide-react";
import { timeAgo } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import type { Activity } from "@/lib/types";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "lead.created": UserPlus, "dm.sent": Send, "dm.received": MessageCircle, "lead.stage": ArrowRightLeft, "lead.closed": Trophy, "sale.created": DollarSign,
  "sale.refunded": RotateCcw, "sale.disputed": AlertTriangle, "payment.received": Wallet, "expense.created": Receipt, "task.done": CheckCircle2, "import.done": Download,
  "account.password": KeyRound, "airtable.error": AlertTriangle, "automation.ran": Zap, "automation.note": Zap, "automation.stage": Zap, "deal.created": Handshake, "deal.prelaunch": Rocket,
  "form.submitted": ClipboardList, "note.added": StickyNote, "statements.frozen": FileText, "whop.check": RefreshCw, "call.booked": PhoneCall, "call.logged": PhoneCall,
};
/** Any type without its own icon gets its family's (e.g. a new "automation.x" gets the automation one), else a dot. */
const iconFor = (t: string) => ICONS[t] ?? Object.entries(ICONS).find(([k]) => k.split(".")[0] === t.split(".")[0])?.[1] ?? Circle;

export function ActivityList({ items, currency, empty, now }: { items: Activity[]; currency: string; empty: string; now?: number }) {
  if (!items.length) return <p className="body-md px-2 py-6 text-center text-on-surface-variant">{empty}</p>;
  return (
    <ul className="flex flex-col">
      {items.map((a) => { const I = iconFor(a.type); return (
        <li key={a.id} className="flex items-start gap-3 rounded-lg px-2 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><I className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="body-md font-semibold">{a.title}{a.amount_cents != null && <span className="tabular-nums"> · {formatMoney(a.amount_cents, currency)}</span>}</p>
            {a.detail && <p className="body-sm truncate text-on-surface-variant">{a.detail}</p>}
          </div>
          <time className="body-sm shrink-0 text-on-surface-variant" dateTime={a.created_at} suppressHydrationWarning>{timeAgo(a.created_at, now)}</time>
        </li>); })}
    </ul>
  );
}
