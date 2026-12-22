/** Target margin from the job tracker sheet (Job Summary: "Target margin on work done", 15%). */
export const MARGIN_TARGET_PCT = 15;

/** The last n months as "YYYY-MM", oldest first, ending with the month of `today` (YYYY-MM-DD). */
export function lastMonths(today: string, n: number): string[] {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - n + i, 1)).toISOString().slice(0, 7));
}

/** First day of the Indian financial year (1 April) that `today` falls in. */
export function fyStart(today: string): string {
  const [y, m] = today.split("-").map(Number);
  return `${m >= 4 ? y : y - 1}-04-01`;
}

/** Adds up paise per key. */
export function sumBy<T>(rows: T[], key: (row: T) => string, paise: (row: T) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) out.set(key(r), (out.get(key(r)) ?? 0) + paise(r));
  return out;
}

/** Forecast margin against the target: a loss is bad, under target is a warning. */
export function marginTone(pct: number | null): "good" | "warn" | "bad" | "neutral" {
  if (pct === null) return "neutral";
  if (pct < 0) return "bad";
  return pct < MARGIN_TARGET_PCT ? "warn" : "good";
}

/** Usual due dates for a month's TDS deposit and GST returns (monthly filers), all in the following month. March TDS is due 30 April. */
export function taxDeadlines(period: string) {
  const m = Number(period.slice(5, 7));
  const next = new Date(Date.UTC(Number(period.slice(0, 4)), m, 1)).toISOString().slice(0, 7); // month index m = the month after
  return [
    { key: "tds_on", label: "TDS deposit", due: `${next}-${m === 3 ? "30" : "07"}` },
    { key: "gstr1_on", label: "GSTR-1", due: `${next}-11` },
    { key: "gstr3b_on", label: "GSTR-3B", due: `${next}-20` },
  ] as const;
}

export type RatedOrder = {
  id: string;
  category_id: string;
  unit: string | null;
  quantity: number | string | null;
  amount_excl_gst: number | string;
  order_date: string;
  created_at: string;
  fulfilment_status: string;
};

/**
 * Rate per unit (paise, excl. GST) of each order with a quantity and unit, and its change in % against the
 * previous order in the same category and unit.
 * shortcut: matches on category + unit, not the exact item; add an item field if steel grades get mixed up.
 */
export function rateHistory(orders: RatedOrder[]): Map<string, { ratePaise: number; changePct: number | null }> {
  const out = new Map<string, { ratePaise: number; changePct: number | null }>();
  const last = new Map<string, number>();
  const rated = orders
    .filter((o) => Number(o.quantity) > 0 && o.unit?.trim() && o.fulfilment_status !== "cancelled")
    .sort((a, b) => (a.order_date + a.created_at).localeCompare(b.order_date + b.created_at));
  for (const o of rated) {
    const key = `${o.category_id}|${o.unit!.trim().toLowerCase()}`;
    const ratePaise = Math.round((Number(o.amount_excl_gst) * 100) / Number(o.quantity));
    const prev = last.get(key);
    out.set(o.id, { ratePaise, changePct: prev ? ((ratePaise - prev) / prev) * 100 : null });
    last.set(key, ratePaise);
  }
  return out;
}

/** The five monthly-close steps for a month, in order; bank check and closing the books have no fixed date. */
export function closeSteps(period: string) {
  return [
    ...taxDeadlines(period),
    { key: "bank_on", label: "Bank balances checked", due: null },
    { key: "closed_on", label: "Books closed", due: null },
  ] as const satisfies ReadonlyArray<{ key: string; label: string; due: string | null }>;
}

/** A close step's state on `today`: done, overdue (past its due date) or still open. */
export function stepState(doneOn: string | null | undefined, due: string | null, today: string): "done" | "overdue" | "open" {
  if (doneOn) return "done";
  return due && today > due ? "overdue" : "open";
}
