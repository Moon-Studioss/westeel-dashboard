"use client";

import Link from "next/link";
import type { ActiveProjectRow, CashOverviewBlockData, PayablesBlockData, ReceivablesBlockData } from "@/lib/overview/queries";
import type { CohortFunnelResult, LeadSourceBreakdownItem, SalespersonBreakdownItem } from "@/lib/rules/sales";
import { formatPaise } from "@/lib/money";
import { topParts, type Part } from "@/lib/overview/chart-parts";

const rupees = (paise: number) => formatPaise(paise, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const bar = (value: number, max: number) => (value > 0 ? `max(2px, ${(value / max) * 100}%)` : "0");

type Pair = { label: string; a: number; b: number };

/** Grouped bars on one scale: money in beside money out (or tons). Colours are validated for both themes. */
function PairBarsCard({ title, pairs: buckets, names, empty, format = rupees }: { title: string; pairs: Pair[]; names: [string, string]; empty: string; format?: (v: number) => string }) {
  const max = Math.max(0, ...buckets.flatMap((b) => [b.a, b.b]));

  return (
    <section className="glass-panel rounded-3xl p-5 space-y-5 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--series-in)]" />
            {names[0]}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--series-out)]" />
            {names[1]}
          </span>
        </div>
      </div>

      {max === 0 ? (
        <p className="h-48 flex items-center justify-center text-xs text-slate-500">{empty}</p>
      ) : (
        <div>
          <div className="h-48 flex items-end gap-2 border-b border-[var(--line)]">
            {buckets.map((b) => (
              <div
                key={b.label}
                tabIndex={0}
                aria-label={`${b.label}: ${names[0]} ${format(b.a)}, ${names[1]} ${format(b.b)}`}
                className="group relative flex-1 h-full flex items-end justify-center gap-0.5 rounded-t-xl outline-none hover:bg-[var(--hover)] focus-visible:bg-[var(--hover)] transition-colors"
              >
                <span className="w-3 sm:w-5 rounded-t-[4px] bg-[var(--series-in)]" style={{ height: bar(b.a, max) }} />
                <span className="w-3 sm:w-5 rounded-t-[4px] bg-[var(--series-out)]" style={{ height: bar(b.b, max) }} />
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg bg-[var(--ink)] text-[var(--ink-inv)] px-3 py-2 text-xs leading-5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"
                >
                  <span className="block font-medium">{b.label}</span>
                  <span className="block">{names[0]} {format(b.a)}</span>
                  <span className="block">{names[1]} {format(b.b)}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            {buckets.map((b) => (
              <span key={b.label} className="flex-1 text-center text-[11px] text-slate-500">
                {b.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function MoneyByAgeChart({ receivables, payables }: { receivables: ReceivablesBlockData; payables: PayablesBlockData }) {
  return (
    <PairBarsCard
      title="Money in and out by age"
      names={["To collect", "To pay"]}
      empty="Nothing to collect or pay yet."
      pairs={[
        { label: "Current", a: receivables.current_paise, b: payables.current_paise },
        { label: "1–30 days", a: receivables.bucket1_30_paise, b: payables.bucket1_30_paise },
        { label: "31–60 days", a: receivables.bucket31_60_paise, b: payables.bucket31_60_paise },
        { label: "61–90 days", a: receivables.bucket61_90_paise, b: payables.bucket61_90_paise },
        { label: "90+ days", a: receivables.bucket_over90_paise, b: payables.bucket_over90_paise },
      ]}
    />
  );
}

export function MonthlyCashChart({ months }: { months: Pair[] }) {
  return <PairBarsCard title="Received and paid, last 6 months" names={["Received", "Paid"]} empty="Nothing received or paid in the last 6 months." pairs={months} />;
}

/** Tons fabricated and erected per week (weeks start Monday), from daily progress. */
export function WeeklyTonsChart({ weeks }: { weeks: Pair[] }) {
  return <PairBarsCard title="Tons per week, last 8 weeks" names={["Fabricated", "Erected"]} empty="No tons reported in the last 8 weeks." pairs={weeks} format={(t) => `${t} MT`} />;
}

/** Single-series horizontal bars for this month's lead cohort; counts are labelled directly. */
export function SalesFunnelChart({ funnel }: { funnel: CohortFunnelResult }) {
  const steps = [
    { label: "Leads", step: funnel.leads_received },
    { label: "Meetings", step: funnel.with_meeting },
    { label: "Quoted", step: funnel.quoted },
    { label: "Won", step: funnel.won },
  ];
  const top = Math.max(1, funnel.leads_received.count);

  return (
    <section className="glass-panel rounded-3xl p-5 space-y-5 h-full">
      <h3 className="text-base font-semibold text-slate-900">Sales funnel this month</h3>
      <div className="space-y-4">
        {steps.map(({ label, step }, i) => (
          <div key={label} className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500">{label}</span>
              <span className="text-slate-900 font-medium">
                {step.count}
                {i > 0 && <span className="text-slate-400 font-normal"> · {step.percentage}%</span>}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--hover)]">
              <div className="h-full rounded-full bg-[var(--series-in)]" style={{ width: `${(step.count / top) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      {funnel.small_sample_note && <p className="text-[11px] text-slate-500">{funnel.small_sample_note}</p>}
    </section>
  );
}

const card = "glass-panel rounded-3xl p-5 space-y-4 h-full";
const heading = "text-base font-semibold text-slate-900";
const emptyNote = (text: string) => <p className="h-40 flex items-center justify-center text-xs text-slate-500">{text}</p>;

/** "₹12.5 L" style total that fits inside the donut. */
const compact = (paise: number) => {
  const r = paise / 100;
  return r >= 1e7 ? `₹${(r / 1e7).toFixed(1)} Cr` : r >= 1e5 ? `₹${(r / 1e5).toFixed(1)} L` : rupees(paise);
};

/** Donut for one whole split into a few parts; the legend repeats every name, amount and share as text. */
export function DonutCard({ title, parts, unit, empty, money }: { title: string; parts: Part[]; unit: string; empty: string; money?: boolean }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const show = (v: number) => (money ? rupees(v) : String(v));
  const R = 50;
  const C = 2 * Math.PI * R;
  const starts = parts.map((_, i) => (parts.slice(0, i).reduce((sum, p) => sum + p.value, 0) / (total || 1)) * C);
  const pct = (v: number) => Math.round((v / (total || 1)) * 100);

  return (
    // Legend sits beside the donut only when this card is wide enough (container query), else below it.
    <section className={`${card} @container`}>
      <h3 className={heading}>{title}</h3>
      {total === 0 ? (
        emptyNote(empty)
      ) : (
        <div className="flex flex-col @sm:flex-row items-center gap-5">
          <div className="relative w-36 h-36 shrink-0">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" role="img" aria-label={`${title}: ${parts.map((p) => `${p.label} ${show(p.value)}`).join(", ")}`}>
              {parts.map((p, i) => {
                const len = (p.value / total) * C;
                return (
                  <circle
                    key={p.label}
                    cx="60"
                    cy="60"
                    r={R}
                    fill="none"
                    stroke={`var(--cat-${i + 1})`}
                    strokeWidth="16"
                    // 2px surface gap between slices
                    strokeDasharray={`${parts.length > 1 ? Math.max(len - 2, 0.5) : len} ${C}`}
                    strokeDashoffset={-starts[i]}
                  >
                    <title>{`${p.label}: ${show(p.value)} (${pct(p.value)}%)`}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`${money ? "text-lg" : "text-2xl"} font-semibold text-slate-900 tabular-nums`}>{money ? compact(total) : total}</span>
              <span className="text-[11px] text-slate-500">{unit}</span>
            </div>
          </div>
          <ul className="w-full @sm:w-auto @sm:flex-1 min-w-0 space-y-2 text-xs">
            {parts.map((p, i) => (
              <li key={p.label} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: `var(--cat-${i + 1})` }} />
                <span className="flex-1 w-0 truncate text-slate-600">{p.label}</span>
                <span className="ml-auto text-slate-900 font-medium tabular-nums">{show(p.value)}</span>
                <span className="w-9 text-right text-slate-400">{pct(p.value)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ProjectsByStageChart({ projects }: { projects: ActiveProjectRow[] }) {
  const counts = new Map<string, number>();
  for (const p of projects) counts.set(p.stage_name || "Not started", (counts.get(p.stage_name || "Not started") ?? 0) + 1);
  const parts = topParts([...counts].map(([label, value]) => ({ label, value })));
  return <DonutCard title="Projects by stage" parts={parts} unit={projects.length === 1 ? "project" : "projects"} empty="No active projects yet." />;
}

export function LeadSourcesChart({ sources }: { sources: LeadSourceBreakdownItem[] }) {
  const parts = topParts(sources.map((s) => ({ label: s.source_name, value: s.leads_count })));
  return <DonutCard title="Leads by source this month" parts={parts} unit="leads" empty="No leads this month yet." />;
}

/** One row per active project: milestones done out of total; delayed projects carry a red bar and a "Delayed" label. */
export function ProjectProgressChart({ projects }: { projects: ActiveProjectRow[] }) {
  const shown = projects.slice(0, 6);
  return (
    <section className={card}>
      <h3 className={heading}>Project progress</h3>
      {projects.length === 0 ? (
        emptyNote("No active projects yet.")
      ) : (
        <ul className="space-y-3.5">
          {shown.map((p) => {
            const done = p.total_milestones ? p.completed_milestones / p.total_milestones : 0;
            return (
              <li key={p.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate text-slate-600">
                    {p.code} · {p.name}
                  </span>
                  <span className="shrink-0 text-slate-900 font-medium">
                    {p.completed_milestones}/{p.total_milestones}
                    {p.is_delayed && <span className="text-rose-600 font-normal"> · Delayed</span>}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--hover)]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${done * 100}%`, background: p.is_delayed ? "var(--critical)" : "var(--series-in)" }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {projects.length > shown.length && (
        <Link href="/x9admin/projects" className="block text-xs text-slate-500 hover:text-slate-900">
          +{projects.length - shown.length} more projects
        </Link>
      )}
    </section>
  );
}

/** Where the money stands: bank cash, what is owed both ways, and the 30-day forecast with its required note. */
export function CashPositionChart({
  cash,
  receivables,
  payables,
}: {
  cash: CashOverviewBlockData;
  receivables: ReceivablesBlockData;
  payables: PayablesBlockData;
}) {
  const rows = [
    { label: "Cash in bank", value: cash.cash_on_hand_paise },
    { label: "To collect", value: receivables.total_receivable_paise },
    { label: "To pay", value: payables.total_payable_paise },
    { label: "Cash in 30 days", value: cash.projected_30d_cash_paise },
  ];
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <section className={card}>
      <h3 className={heading}>Cash position</h3>
      <ul className="space-y-3.5">
        {rows.map((r) => (
          <li key={r.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-600">{r.label}</span>
              <span className={`font-medium ${r.value < 0 ? "text-rose-600" : "text-slate-900"}`}>
                {r.value < 0 ? `−${rupees(-r.value)} · Shortfall` : rupees(r.value)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--hover)]">
              <div
                className="h-full rounded-full"
                style={{ width: bar(Math.abs(r.value), max), background: r.value < 0 ? "var(--critical)" : "var(--ink)" }}
              />
            </div>
          </li>
        ))}
      </ul>
      {cash.is_stale && cash.stale_warning && <p className="text-[11px] text-amber-700">{cash.stale_warning}</p>}
      <p className="text-[11px] text-slate-500">{cash.mandatory_label}</p>
    </section>
  );
}

/** Per salesperson: meetings, quotes and wins this month as three labelled bars on one shared scale. */
export function SalesTeamChart({ people }: { people: SalespersonBreakdownItem[] }) {
  const series = [
    { key: "meetings_held", label: "Meetings", color: "var(--cat-1)" },
    { key: "enquiries_quoted", label: "Quoted", color: "var(--cat-2)" },
    { key: "projects_won", label: "Won", color: "var(--cat-3)" },
  ] as const;
  const max = Math.max(0, ...people.flatMap((p) => series.map((s) => p[s.key])));
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>Sales team this month</h3>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      {people.length === 0 || max === 0 ? (
        emptyNote("No sales activity this month yet.")
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
          {people.map((p) => (
            <li key={p.salesperson_id} className="space-y-1.5">
              <div className="text-xs text-slate-900 font-medium truncate">{p.salesperson_name}</div>
              {series.map((s) => (
                <div key={s.key} className="flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-[var(--hover)]">
                    <div className="h-full rounded-full" style={{ width: bar(p[s.key], max), background: s.color }} />
                  </div>
                  <span className="w-16 shrink-0 text-[11px] text-slate-500">
                    {p[s.key]} {s.label.toLowerCase()}
                  </span>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
