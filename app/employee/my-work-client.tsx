"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Target, CheckSquare } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, shortDate } from "@/components/page-kit";
import { TaskItem } from "@/lib/tasks/types";
import type { ProjectListItem } from "@/lib/projects/queries";
import { EnquiryItem } from "@/lib/sales/types";
import { DailyTarget, targetState } from "@/lib/targets/types";
import { updateAchievedAction } from "@/lib/targets/actions";
import { TonsDone, tonsPercent } from "@/lib/rules/projects";
import { formatMeeting, istDateOf } from "@/lib/sales/meeting";

export type Job = "accounts" | "project_manager" | "sales" | null;

const field = "h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900";
const STATE = { met: ["good", "Met"], short: ["warn", "Short"], open: ["neutral", "Not filled"] } as const;

function TargetRow({ t }: { t: DailyTarget }) {
  const router = useRouter();
  const [achieved, setAchieved] = useState(t.achieved_qty?.toString() ?? "");
  const [note, setNote] = useState(t.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tone, word] = STATE[targetState(t)];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await updateAchievedAction({ id: t.id, achieved_qty: achieved, note });
    setBusy(false);
    if (res.error) setError(res.error);
    else router.refresh();
  };

  return (
    <li className="border-t border-[var(--line)] pt-4 first:border-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm text-slate-900">
          {t.title}
          {t.target_qty !== null && <span className="text-slate-500 tabular-nums"> · target {t.target_qty}{t.unit ? ` ${t.unit}` : ""}</span>}
        </div>
        <span className="text-xs shrink-0"><StatusDot tone={tone}>{word}</StatusDot></span>
      </div>
      <form onSubmit={save} className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr_auto]">
        <label className="sr-only" htmlFor={`done-${t.id}`}>Done</label>
        <input id={`done-${t.id}`} type="number" min="0" step="any" inputMode="decimal" placeholder={t.unit ? `Done (${t.unit})` : "Done"} value={achieved} onChange={(e) => setAchieved(e.target.value)} className={field} />
        <label className="sr-only" htmlFor={`note-${t.id}`}>Note</label>
        <input id={`note-${t.id}`} maxLength={500} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className={field} />
        <button type="submit" disabled={busy} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">Save</button>
      </form>
      {error && <p role="alert" className="text-xs text-rose-600 mt-1">{error}</p>}
    </li>
  );
}

export function EmployeeMyWorkClient({
  job,
  today,
  tasks,
  targets,
  projects,
  tons,
  reportsToday,
  enquiries,
  jobWork,
}: {
  job: Job;
  today: string;
  tasks: TaskItem[];
  targets: DailyTarget[];
  projects: ProjectListItem[];
  tons: Record<string, TonsDone>;
  reportsToday: string[];
  enquiries: EnquiryItem[];
  /** The Accountant's money board or the Project Manager's production board, rendered on the server. */
  jobWork?: React.ReactNode;
}) {
  const openTasks = tasks.filter((t) => t.status !== "done");
  const overdue = openTasks.filter((t) => t.is_overdue).length;
  const visits = enquiries.filter((e) => e.status === "open" && e.meeting_at && istDateOf(e.meeting_at) === today);
  const followUps = enquiries.filter((e) => e.status !== "won" && e.status !== "lost" && e.next_followup_date && e.next_followup_date <= today);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My work"
        summary={[
          `${targets.length} ${targets.length === 1 ? "target" : "targets"} today`,
          `${openTasks.length} open ${openTasks.length === 1 ? "task" : "tasks"}`,
          overdue && `${overdue} overdue`,
        ].filter(Boolean).join(" · ")}
      />

      <section className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby="my-targets">
        <h2 id="my-targets" className="text-lg font-semibold text-slate-900">Today&apos;s targets</h2>
        {targets.length === 0 ? (
          <EmptyState icon={<Target />} title="No targets today" text="The owner hasn't set a target for you today." />
        ) : (
          <ul className="space-y-4">{targets.map((t) => <TargetRow key={t.id} t={t} />)}</ul>
        )}
      </section>

      {job === "project_manager" && (
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="my-progress">
          <div className="p-5 pb-3 flex items-baseline justify-between gap-3">
            <div>
              <h2 id="my-progress" className="text-lg font-semibold text-slate-900">Today&apos;s progress</h2>
              <p className="text-sm text-slate-500">{reportsToday.length} of {projects.length} active projects reported today</p>
            </div>
            <Link href="/employee/site-report" className="press h-10 px-4 btn-spatial-blue text-sm inline-flex items-center shrink-0 whitespace-nowrap">Send progress</Link>
          </div>
          {projects.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">No active projects.</p>
          ) : (
            <ul>
              {projects.map((p) => {
                const fab = tons[p.id]?.fabricated ?? 0;
                const pct = tonsPercent(fab, p.steel_tons);
                const sent = reportsToday.includes(p.id);
                return (
                  <li key={p.id} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {p.code} · {fab} {p.steel_tons ? `of ${p.steel_tons} MT fabricated (${pct}%)` : "MT fabricated"}
                      </div>
                    </div>
                    <span className="text-xs shrink-0"><StatusDot tone={sent ? "good" : "warn"}>{sent ? "Sent" : "Not sent"}</StatusDot></span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {job === "sales" && (
        <section className="glass-panel rounded-2xl p-5 space-y-3" aria-labelledby="my-sales">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 id="my-sales" className="text-lg font-semibold text-slate-900">Today&apos;s visits</h2>
              <p className="text-sm text-slate-500">{followUps.length} {followUps.length === 1 ? "follow-up" : "follow-ups"} due</p>
            </div>
            <Link href="/employee/quick-log" className="press h-10 px-4 btn-spatial-blue text-sm inline-flex items-center shrink-0 whitespace-nowrap">Log a call or visit</Link>
          </div>
          {visits.length === 0 ? (
            <p className="text-sm text-slate-500">No visits booked for today.</p>
          ) : (
            <ul className="space-y-2">
              {visits.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-900 truncate">{e.title}{e.customer?.name ? ` · ${e.customer.name}` : ""}</span>
                  {e.meeting_at && <span className="text-xs text-slate-500 shrink-0">{formatMeeting(e.meeting_at)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {jobWork}

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="my-tasks">
        <div className="p-5 pb-3 flex items-baseline justify-between gap-3">
          <h2 id="my-tasks" className="text-lg font-semibold text-slate-900">Open tasks</h2>
          <Link href="/employee/tasks" className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">All tasks <ChevronRight className="w-4 h-4" /></Link>
        </div>
        {openTasks.length === 0 ? (
          <EmptyState icon={<CheckSquare />} title="Nothing open" text="Tasks the owner gives you show up here." />
        ) : (
          <ul>
            {openTasks.map((t) => (
              <li key={t.id} className="border-t border-[var(--line)]">
                <Link href={`/employee/tasks?id=${t.id}`} className="px-5 py-3 flex items-center justify-between gap-3 text-sm hover:bg-[var(--hover)]">
                  <div className="min-w-0">
                    <div className="text-slate-900 truncate">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {[t.kind === "issue" ? "Issue" : null, t.project?.code, t.due_date ? `Due ${shortDate(t.due_date)}` : null].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <span className="text-xs shrink-0">
                    <StatusDot tone={t.is_overdue ? "bad" : t.status === "blocked" ? "warn" : "neutral"}>
                      {t.is_overdue ? "Overdue" : t.status === "blocked" ? "Blocked" : t.status === "in_progress" ? "In progress" : "Open"}
                    </StatusDot>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
