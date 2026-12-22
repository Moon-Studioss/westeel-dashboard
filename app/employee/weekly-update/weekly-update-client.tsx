"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";
import { projectState } from "@/components/production-board";
import { saveWeeklyUpdateAction } from "@/lib/production/actions";
import type { ProductionRow, WeeklyUpdate } from "@/lib/production/queries";
import { DELAY_REASONS, DELAY_REASON_LABELS } from "@/lib/projects/types";
import { ACTIVITIES, addDays } from "@/lib/rules/projects";

const field = "w-full h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm";

export function WeeklyUpdateClient({ week, last, rows, updates }: { week: string; last: boolean; rows: ProductionRow[]; updates: WeeklyUpdate[] }) {
  const router = useRouter();
  const done = rows.filter((r) => updates.some((u) => u.project_id === r.id)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly update"
        summary={`Week of ${shortDate(week)} · due ${shortDate(addDays(week, 5))}, 12 noon · ${done} of ${rows.length} done`}
        action={
          <StatusTabs
            label="Week"
            tabs={[
              { key: "this", label: "This week" },
              { key: "last", label: "Last week" },
            ]}
            value={last ? "last" : "this"}
            onChange={(k) => router.push(k === "last" ? "/employee/weekly-update?week=last" : "/employee/weekly-update")}
          />
        }
      />
      {rows.length === 0 ? (
        <p className="glass-panel rounded-2xl p-5 text-sm text-slate-500">No active projects.</p>
      ) : (
        rows.map((r) => <ProjectUpdate key={`${r.id}-${week}`} row={r} week={week} saved={updates.find((u) => u.project_id === r.id) ?? null} />)
      )}
    </div>
  );
}

function ProjectUpdate({ row, week, saved }: { row: ProductionRow; week: string; saved: WeeklyUpdate | null }) {
  const router = useRouter();
  const [reason, setReason] = useState<string>(saved?.delay_reason ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const s = projectState(row);
  const id = (k: string) => `${row.id}-${k}`;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMessage(null);
    const res = await saveWeeklyUpdateAction({
      projectId: row.id,
      weekStart: week,
      percent: String(f.get("percent") ?? ""),
      delayReason: reason,
      delayNote: String(f.get("delayNote") ?? ""),
      note: String(f.get("note") ?? ""),
    });
    setBusy(false);
    setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: "Saved. The owner can see it." });
    if (!res.error) router.refresh();
  }

  return (
    <form onSubmit={save} className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby={id("title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id("title")} className="text-lg font-semibold text-slate-900">{row.name}</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {row.code} · {ACTIVITIES.map((a) => `${a.label.toLowerCase()} ${row.done[a.key]}`).join(" · ")} MT
            {row.steel_tons !== null && ` of ${row.steel_tons} MT`}
          </p>
        </div>
        <div className="text-xs text-right space-y-1">
          <StatusDot tone={s.tone}>{s.word}</StatusDot>
          <div>{saved ? <StatusDot tone="good">Sent {shortDate(saved.updated_at)}</StatusDot> : <StatusDot tone="neutral">Not sent</StatusDot>}</div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div>
          <label htmlFor={id("percent")} className="block text-xs text-slate-500 mb-1">Complete (%)</label>
          <input id={id("percent")} name="percent" type="number" min="0" max="100" step="1" inputMode="numeric" required defaultValue={saved?.percent_complete ?? row.update?.percent_complete ?? ""} className={field} />
        </div>
        <div>
          <label htmlFor={id("reason")} className="block text-xs text-slate-500 mb-1">Delay this week</label>
          <select id={id("reason")} value={reason} onChange={(e) => setReason(e.target.value)} className={field}>
            <option value="">No delay</option>
            {DELAY_REASONS.map((r) => <option key={r} value={r}>{DELAY_REASON_LABELS[r]}</option>)}
          </select>
        </div>
      </div>
      {reason && (
        <div>
          <label htmlFor={id("delayNote")} className="block text-xs text-slate-500 mb-1">What is causing it, and what is being done</label>
          <textarea id={id("delayNote")} name="delayNote" rows={2} maxLength={1000} required defaultValue={saved?.delay_note ?? ""} className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm" />
        </div>
      )}
      <div>
        <label htmlFor={id("note")} className="block text-xs text-slate-500 mb-1">Rework, workshop or detailer issues (optional)</label>
        <textarea id={id("note")} name="note" rows={2} maxLength={1000} defaultValue={saved?.note ?? ""} className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm" />
      </div>
      <div className="flex items-center justify-end gap-3">
        {message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>}
        <button type="submit" disabled={busy} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Saving…" : saved ? "Update" : "Send update"}</button>
      </div>
    </form>
  );
}
