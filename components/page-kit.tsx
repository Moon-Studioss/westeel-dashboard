import type { ReactNode } from "react";

/**
 * Shared page pieces so every screen reads the same: plain title with one line of live data,
 * status tabs whose counts are also filters, dot + word status, and empty states that offer the next step.
 */

export function PageHeader({ title, summary, action }: { title: string; summary?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {summary && <p className="text-sm text-slate-500 mt-1">{summary}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function StatusTabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (key: K) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 p-1 rounded-xl border bg-[var(--surface)] overflow-x-auto self-start max-w-full">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={`shrink-0 h-8 px-3 rounded-lg text-xs transition-colors cursor-pointer ${
            value === t.key
              ? "bg-[var(--ink)] text-[var(--ink-inv)]"
              : "text-[var(--muted)] hover:text-[var(--c-text)] hover:bg-[var(--hover)]"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 tabular-nums opacity-60">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

const DOT = { good: "bg-emerald-500", warn: "bg-amber-500", bad: "bg-rose-500", info: "bg-blue-500", neutral: "bg-slate-400" };

/** Colour is never the only signal: the word carries the meaning. */
export function StatusDot({ tone, children }: { tone: keyof typeof DOT; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-slate-700 whitespace-nowrap">
      <span className={`w-2 h-2 rounded-full shrink-0 ${DOT[tone]}`} />
      {children}
    </span>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="py-16 px-6 flex flex-col items-center text-center gap-3">
      {icon && <span className="text-slate-400 [&>svg]:w-6 [&>svg]:h-6">{icon}</span>}
      <div>
        <p className="text-base font-medium text-slate-900">{title}</p>
        {text && <p className="text-sm text-slate-500 mt-1 max-w-md">{text}</p>}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** One headline number. Value stays neutral unless it is a warning the owner must see. */
export function StatTile({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "bad" | "warn" | "good" }) {
  const color = tone === "bad" ? "text-rose-600" : tone === "warn" ? "text-amber-600" : tone === "good" ? "text-emerald-600" : "text-slate-900";
  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-semibold mt-1 tabular-nums ${color}`}>{value}</div>
      {note && <div className="text-xs text-slate-500 mt-1">{note}</div>}
    </div>
  );
}

/** "2 Nov 2026" from a YYYY-MM-DD business date (IST dates are stored as plain dates). */
export function shortDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d.slice(0, 10) + "T00:00:00"));
}
