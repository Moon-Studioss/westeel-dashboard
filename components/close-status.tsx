import { StatusDot, shortDate } from "@/components/page-kit";
import type { MonthClose } from "@/lib/accounts/queries";
import { closeSteps, stepState } from "@/lib/rules/accounts";

const TONE = { done: "good", overdue: "bad", open: "neutral" } as const;

/** One month's close steps (TDS, GST returns, bank check, books) with done / overdue / due. */
export function CloseStatus({ period, close, today }: { period: string; close: MonthClose | undefined; today: string }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5 text-sm">
      {closeSteps(period).map((s) => {
        const state = stepState(close?.[s.key], s.due, today);
        return (
          <li key={s.key}>
            <div className="text-slate-900">{s.label}</div>
            <div className="text-xs">
              <StatusDot tone={TONE[state]}>{state === "done" ? `Done ${shortDate(close?.[s.key])}` : state === "overdue" ? "Overdue" : s.due ? `Due ${shortDate(s.due)}` : "Not done"}</StatusDot>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
