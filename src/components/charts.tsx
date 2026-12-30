// Small, dependency-free charts. The trend chart is the screen's main chart and uses the
// accent; ranked lists are neutral with the accent only on the leading row. Values are
// always printed next to the marks so nothing depends on colour or hover alone.

export function BarList({ data, label, empty = "No data for these filters", highlight = 0 }: { data: { name: string; count: number }[]; label: string; empty?: string; highlight?: number | null }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  if (!data.length || data.every((d) => d.count === 0)) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3" aria-label={label}>
      {data.map((d, i) => (
        <li key={`${i}-${d.name}`} className="text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-secondary" title={d.name}>{d.name}</span>
            <span className="font-mono text-xs tabular-nums text-foreground">{d.count}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
            <div
              className={`bar-grow h-full rounded-full ${i === highlight && d.count > 0 ? "bg-series-1" : "bg-series-neutral"}`}
              style={{ width: `${(d.count / max) * 100}%`, animationDelay: `${i * 50}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Daily report counts as a column chart (inline SVG). The busiest day is highlighted (the latest one if several tie). */
export function TrendChart({ data, label }: { data: { date: string; count: number }[]; label: string }) {
  if (!data.length) return <p className="text-sm text-muted">No reports in this period</p>;
  const W = 720, H = 240, P = { l: 28, r: 4, t: 12, b: 26 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const bw = (W - P.l - P.r) / data.length;
  const barW = Math.min(44, Math.max(1.5, bw * 0.64)); // capped so a one-day range is not a solid slab
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - v / top);
  const labelEvery = Math.ceil(data.length / 7);
  const total = data.reduce((a, d) => a + d.count, 0);
  const peak = data.reduce((a, d) => (d.count >= a.count ? d : a), data[0]);
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span>
          <span className="font-display text-[31px] sm:text-[28px] font-bold leading-none tabular-nums">{total}</span>
          <span className="ml-1.5 text-sm text-muted">report{total === 1 ? "" : "s"} in {data.length} day{data.length === 1 ? "" : "s"}</span>
        </span>
        <span className="text-sm text-muted">
          Busiest day <span className="text-foreground">{fmt(peak.date)}</span> with <span className="tabular-nums text-foreground">{peak.count}</span>
        </span>
      </figcaption>
      {/* Reversed so that, where the chart must scroll, it opens on the newest days. */}
      <div className="-mx-1 flex flex-row-reverse overflow-x-auto px-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[560px] shrink-0 lg:min-w-0" role="img" aria-label={`${label}: ${total} reports over ${data.length} days, peak ${max} per day.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={P.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" fill="var(--muted)" fontFamily="var(--font-mono)">{t}</text>
          </g>
        ))}
        {data.map((d, i) => (
          <g key={d.date}>
            {d.count > 0 && (
              <rect
                x={P.l + i * bw + (bw - barW) / 2}
                y={y(d.count)}
                width={barW}
                height={H - P.b - y(d.count)}
                fill={d.date === peak.date ? "var(--series-1)" : "var(--series-neutral)"}
                rx={Math.min(3, bw * 0.2)}
                className="col-grow"
                style={{ animationDelay: `${Math.round((i / data.length) * 400)}ms` }}
              >
                <title>{`${fmt(d.date)}: ${d.count}`}</title>
              </rect>
            )}
            {i % labelEvery === 0 && (
              <text x={P.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)" fontFamily="var(--font-mono)">{fmt(d.date)}</text>
            )}
          </g>
        ))}
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="var(--border-strong)" />
      </svg>
      </div>
    </figure>
  );
}

function niceTicks(max: number) {
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const n = max / mag;
  const step = max <= 4 ? 1 : (n <= 2 ? 0.5 : n <= 5 ? 1 : 2) * mag;
  const out: number[] = [];
  for (let v = 0; v < max + step; v += step) out.push(Math.round(v));
  return out;
}
