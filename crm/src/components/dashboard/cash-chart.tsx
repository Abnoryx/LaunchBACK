"use client";
import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/money";

export type Bucket = { key: string; label: string; earned: number; received: number };
const SERIES = [{ k: "earned", name: "Earned", cls: "fill-[var(--series-1)]", dot: "bg-[var(--series-1)]" }, { k: "received", name: "Received", cls: "fill-[var(--series-2)]", dot: "bg-[var(--series-2)]" }] as const;
const H = 220, PAD_L = 56, PAD_B = 24, PAD_T = 12, BAR = 14, GAP = 2;

function niceMax(v: number) {
  if (v <= 0) return 10000;
  const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
/** Rounded top (4px), square at the baseline. */
const barPath = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

export function CashChart({ data, currency }: { data: Bucket[]; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el); return () => ro.disconnect();
  }, [table]);
  const max = niceMax(Math.max(0, ...data.flatMap((d) => [d.earned, d.received])));
  const slot = Math.max(BAR * 2 + GAP + 8, (width - PAD_L - 8) / Math.max(1, data.length));
  const W = PAD_L + slot * data.length + 8;
  const y = (v: number) => PAD_T + (H - PAD_B - PAD_T) * (1 - v / max);
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const every = Math.ceil(data.length / Math.max(2, Math.floor(width / 80)));
  const empty = data.every((d) => !d.earned && !d.received);
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="chart-series">
      <div className="mb-2 flex flex-wrap items-center gap-4 body-sm text-on-surface-variant">
        {SERIES.map((s) => <span key={s.k} className="inline-flex items-center gap-2"><span className={`size-2.5 rounded-full ${s.dot}`} />{s.name}</span>)}
        <button type="button" onClick={() => setTable((t) => !t)} className="state ml-auto rounded-full px-3 py-1 label-md text-primary" aria-pressed={table}>{table ? "Show chart" : "Show table"}</button>
      </div>
      {table ? (
        <table className="w-full body-sm">
          <thead><tr className="text-on-surface-variant"><th className="py-1 text-left font-medium">Period</th><th className="py-1 text-right font-medium">Earned</th><th className="py-1 text-right font-medium">Received</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.key} className="border-t border-outline-variant"><td className="py-1">{d.label}</td><td className="py-1 text-right tabular-nums">{formatMoney(d.earned, currency)}</td><td className="py-1 text-right tabular-nums">{formatMoney(d.received, currency)}</td></tr>)}</tbody>
        </table>
      ) : (
        <div ref={box} className="relative overflow-x-auto">
          {empty && <p className="absolute inset-0 grid place-items-center body-md text-on-surface-variant">No money in this period yet</p>}
          <svg width={W} height={H} role="img" aria-label="Earned versus received by period" className="block min-w-full" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}><line x1={PAD_L} x2={W} y1={y(t)} y2={y(t)} className="stroke-outline-variant" strokeWidth={1} />
                <text x={PAD_L - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-on-surface-variant text-[11px] tabular-nums">{formatMoney(t, currency, { compact: true })}</text></g>
            ))}
            {data.map((d, i) => {
              const x0 = PAD_L + i * slot + (slot - (BAR * 2 + GAP)) / 2;
              return (
                <g key={d.key}>
                  {hover === i && <rect x={PAD_L + i * slot} y={0} width={slot} height={H - PAD_B} className="fill-on-surface/5" />}
                  {SERIES.map((s, j) => { const v = d[s.k]; const top = y(v); return v > 0 ? <path key={s.k} d={barPath(x0 + j * (BAR + GAP), top, BAR, H - PAD_B - top)} className={s.cls} /> : null; })}
                  {i % every === 0 && <text x={PAD_L + i * slot + slot / 2} y={H - 6} textAnchor="middle" className="fill-on-surface-variant text-[11px]">{d.label}</text>}
                  <rect x={PAD_L + i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${d.label}: earned ${formatMoney(d.earned, currency)}, received ${formatMoney(d.received, currency)}`} />
                </g>
              );
            })}
          </svg>
          {h && (
            <div role="tooltip" className="pointer-events-none absolute top-2 rounded-md bg-inverse-surface px-3 py-2 body-sm text-inverse-on-surface shadow-lg"
              style={{ left: Math.min(PAD_L + hover! * slot + slot + 4, W - 160) }}>
              <div className="label-md">{h.label}</div>
              {SERIES.map((s) => <div key={s.k} className="flex items-center gap-2 tabular-nums"><span className={`size-2 rounded-full ${s.dot}`} />{s.name} {formatMoney(h[s.k], currency)}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
