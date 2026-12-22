"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader, StatusDot, shortDate } from "@/components/page-kit";
import { saveMonthCloseAction } from "@/lib/accounts/actions";
import type { MonthClose } from "@/lib/accounts/queries";
import { closeSteps, stepState } from "@/lib/rules/accounts";

const field = "h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm";
const monthName = (m: string) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
const TONE = { done: "good", overdue: "bad", open: "neutral" } as const;

export function MonthCloseClient({ month, today, row, history }: { month: string; today: string; row: MonthClose | null; history: MonthClose[] }) {
  const router = useRouter();
  const steps = closeSteps(month);
  const [dates, setDates] = useState<Record<string, string>>(() => Object.fromEntries(steps.map((s) => [s.key, row?.[s.key] ?? ""])));
  const [note, setNote] = useState(row?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const doneCount = steps.filter((s) => row?.[s.key]).length;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await saveMonthCloseAction({ month, ...dates, note } as Parameters<typeof saveMonthCloseAction>[0]);
    setBusy(false);
    setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: "Saved. The owner can see it." });
    if (!res.error) router.refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly close"
        summary={`${monthName(month)} · ${doneCount} of ${steps.length} done`}
        action={
          <>
            <label htmlFor="close-month" className="sr-only">Month</label>
            <input id="close-month" type="month" value={month} max={today.slice(0, 7)} onChange={(e) => e.target.value && router.push(`?month=${e.target.value}`)} className={field} />
          </>
        }
      />

      <form onSubmit={save} className="glass-panel rounded-2xl overflow-hidden">
        <ul>
          {steps.map((s) => {
            const state = stepState(row?.[s.key], s.due, today);
            return (
              <li key={s.key} className="px-5 py-4 border-t border-[var(--line)] first:border-0 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <label htmlFor={`step-${s.key}`} className="text-sm text-slate-900">{s.label}</label>
                  <div className="text-xs mt-0.5">
                    <StatusDot tone={TONE[state]}>
                      {state === "done" ? `Done ${shortDate(row?.[s.key])}` : state === "overdue" ? `Overdue, was due ${shortDate(s.due)}` : s.due ? `Due ${shortDate(s.due)}` : "Not done yet"}
                    </StatusDot>
                  </div>
                </div>
                <input
                  id={`step-${s.key}`}
                  type="date"
                  max={today}
                  value={dates[s.key]}
                  onChange={(e) => setDates((d) => ({ ...d, [s.key]: e.target.value }))}
                  className={field}
                  aria-describedby="date-help"
                />
              </li>
            );
          })}
        </ul>
        <div className="px-5 py-4 border-t border-[var(--line)] space-y-3">
          <p id="date-help" className="text-xs text-slate-500">Enter the date each step was done. Due dates are the usual ones for monthly GST filers.</p>
          <div>
            <label htmlFor="close-note" className="block text-xs text-slate-500 mb-1">Challan and ARN numbers, or anything the owner should know</label>
            <textarea id="close-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm" />
          </div>
          <div className="flex items-center justify-end gap-3">
            {message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>}
            <button type="submit" disabled={busy} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </form>

      {history.length > 0 && (
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="close-history">
          <h2 id="close-history" className="p-5 pb-3 text-lg font-semibold text-slate-900">Earlier months</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-5 font-normal">Month</th>
                  {steps.map((s) => <th key={s.key} className="py-3 px-4 font-normal">{s.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.month} className="border-t border-[var(--line)]">
                    <td className="py-3 px-5">
                      <button type="button" onClick={() => router.push(`?month=${h.month}`)} className="text-slate-900 hover:underline cursor-pointer">{monthName(h.month)}</button>
                    </td>
                    {closeSteps(h.month).map((s) => {
                      const state = stepState(h[s.key], s.due, today);
                      return (
                        <td key={s.key} className="py-3 px-4 text-xs whitespace-nowrap">
                          <StatusDot tone={TONE[state]}>{state === "done" ? shortDate(h[s.key]) : state === "overdue" ? "Missed" : "—"}</StatusDot>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
