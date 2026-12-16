import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import type { dealTerms } from "@/lib/terms";
import type { Deal } from "@/lib/types";

const day = (ymd: string) => formatDate(`${ymd}T12:00:00Z`, "UTC");
export function DealTermsLine({ d, t, cur }: { d: Deal; t: ReturnType<typeof dealTerms>; cur: string }) {
  return (
    <dl aria-label="Deal terms" className="grid gap-1 body-sm text-on-surface-variant sm:grid-cols-2">
      <div><dt className="inline">Buyout now: </dt><dd className="inline tabular-nums text-on-surface">{formatMoney(t.buyout, cur)}</dd> <span>({d.buyout_multiple}× {formatMoney(t.monthlyShare, cur)}/mo)</span></div>
      <div><dt className="inline">Buyout opens: </dt><dd className="inline">{t.opensOn ? (t.buyoutOpen ? `open since ${day(t.opensOn)}` : day(t.opensOn)) : "set a start date"}</dd></div>
      {d.rate_tier !== "custom" && <div><dt className="inline">Tier: </dt><dd className="inline capitalize">{d.rate_tier}</dd></div>}
      {t.noncompeteEnds && <div><dt className="inline">Non-compete: </dt><dd className="inline">{t.noncompeteActive ? `until ${day(t.noncompeteEnds)}` : `ended ${day(t.noncompeteEnds)}`}</dd></div>}
    </dl>
  );
}
