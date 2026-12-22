"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Target, Trash2 } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, shortDate } from "@/components/page-kit";
import { DailyTarget, TARGET_TEMPLATES, targetState } from "@/lib/targets/types";
import { createTargetAction, deleteTargetAction, copyLastTargetsAction } from "@/lib/targets/actions";

type Person = { id: string; name: string; job: string; choice: string };

/** First ready-made target for this job, or free text when the job has none. */
const firstKind = (choice?: string) => (TARGET_TEMPLATES[choice ?? ""]?.length ? "0" : "other");

const field = "w-full h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900";
const STATE = { met: ["good", "Met"], short: ["warn", "Short"], open: ["neutral", "Not filled"] } as const;

export function TargetsClient({ date, today, targets, people, projects, base, title }: { date: string; today: string; targets: DailyTarget[]; people: Person[]; projects: string[]; base: string; title: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ assigned_to: people[0]?.id ?? "", kind: firstKind(people[0]?.choice), title: "", project: "", target_qty: "", unit: "" });
  const choice = people.find((p) => p.id === form.assigned_to)?.choice ?? "";
  const presets = TARGET_TEMPLATES[choice] ?? [];
  const preset = form.kind === "other" ? undefined : presets[Number(form.kind)];

  const run = async (fn: () => Promise<{ error?: string }>) => {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (res.error) setError(res.error);
    else router.refresh();
    return !res.error;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const what = (preset?.label ?? form.title.trim()) + (form.project ? ` · ${form.project}` : "");
    const unit = preset?.unit ?? form.unit;
    if (await run(() => createTargetAction({ assigned_to: form.assigned_to, title: what, target_qty: form.target_qty, unit, target_date: date })))
      setForm({ ...form, title: "", target_qty: "", unit: "" });
  };

  const met = targets.filter((t) => targetState(t) === "met").length;
  // Everyone with a login, plus anyone who still has a target but has since been deactivated.
  const groups = [...people, ...targets.filter((t) => !people.some((p) => p.id === t.assigned_to)).map((t) => ({ id: t.assigned_to, name: t.assignee?.full_name ?? "Former login", job: "" }))]
    .filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i)
    .map((p) => ({ ...p, items: targets.filter((t) => t.assigned_to === p.id) }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        summary={`${shortDate(date)} · ${targets.length} ${targets.length === 1 ? "target" : "targets"}${targets.length ? ` · ${met} met` : ""}`}
        action={
          <>
            <label className="sr-only" htmlFor="target-day">Day</label>
            <input id="target-day" type="date" value={date} onChange={(e) => e.target.value && router.push(`${base}?date=${e.target.value}`)} className={`${field} w-auto`} />
            {date !== today && (
              <button type="button" onClick={() => router.push(base)} className="press h-10 px-4 btn-spatial-glass text-sm cursor-pointer">
                Today
              </button>
            )}
          </>
        }
      />

      {error && <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm">{error}</div>}

      {people.length === 0 ? (
        <div className="glass-panel rounded-2xl">
          <EmptyState icon={<Target />} title="No logins yet" text="Add the Accountant, Project Manager and Sales Manager logins first, then set their targets here." />
        </div>
      ) : (
        <form onSubmit={add} className="glass-panel rounded-2xl p-4 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label htmlFor="t-person" className="block text-xs text-slate-500 mb-1">For</label>
            <select
              id="t-person"
              value={form.assigned_to}
              onChange={(e) => setForm({ ...form, assigned_to: e.target.value, kind: firstKind(people.find((p) => p.id === e.target.value)?.choice), project: "" })}
              className={field}
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.job ? ` · ${p.job}` : ""}</option>
              ))}
            </select>
          </div>
          <div className="w-full sm:flex-1 sm:min-w-48">
            <label htmlFor="t-kind" className="block text-xs text-slate-500 mb-1">Target</label>
            <select id="t-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className={field}>
              {presets.map((t, i) => (
                <option key={t.label} value={i}>{t.label}</option>
              ))}
              <option value="other">Other target</option>
            </select>
          </div>
          {!preset && (
            <div className="w-full sm:flex-1 sm:min-w-48">
              <label htmlFor="t-title" className="block text-xs text-slate-500 mb-1">Describe the target</label>
              <input id="t-title" required maxLength={180} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={field} />
            </div>
          )}
          {choice === "project_manager" && (
            <div className="w-full sm:w-44">
              <label htmlFor="t-project" className="block text-xs text-slate-500 mb-1">Project</label>
              <select id="t-project" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} className={field}>
                <option value="">All projects</option>
                {projects.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
          )}
          <div className="w-full sm:w-32">
            <label htmlFor="t-qty" className="block text-xs text-slate-500 mb-1">{preset ? `Number (${preset.unit})` : "Number"}</label>
            <input id="t-qty" type="number" min="0" step="any" inputMode="decimal" value={form.target_qty} onChange={(e) => setForm({ ...form, target_qty: e.target.value })} className={field} />
          </div>
          {!preset && (
            <div className="w-full sm:w-28">
              <label htmlFor="t-unit" className="block text-xs text-slate-500 mb-1">Unit</label>
              <input id="t-unit" maxLength={20} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={field} />
            </div>
          )}
          <button type="submit" disabled={busy} className="press h-10 px-5 w-full sm:w-auto btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">
            Add target
          </button>
        </form>
      )}

      {people.length > 0 && targets.length === 0 && (
        <div className="glass-panel rounded-2xl">
          <EmptyState
            icon={<Target />}
            title="No targets for this day"
            text="Add a target above, or repeat the targets from the last day you set them."
            action={
              <button type="button" disabled={busy} onClick={() => run(() => copyLastTargetsAction({ to: date }))} className="press h-10 px-4 btn-spatial-glass text-sm cursor-pointer disabled:opacity-50">
                Copy last day&apos;s targets
              </button>
            }
          />
        </div>
      )}

      {targets.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.filter((g) => g.items.length > 0).map((g) => (
            <div key={g.id} className="glass-panel rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-medium text-slate-900">{g.name}</div>
                {g.job && <div className="text-xs text-slate-500">{g.job}</div>}
              </div>
              <ul className="space-y-3">
                {g.items.map((t) => {
                  const [tone, word] = STATE[targetState(t)];
                  return (
                    <li key={t.id} className="flex items-start justify-between gap-3 border-t border-[var(--line)] pt-3">
                      <div className="min-w-0">
                        <div className="text-sm text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {t.target_qty !== null ? `${t.achieved_qty ?? 0} of ${t.target_qty}${t.unit ? ` ${t.unit}` : ""}` : t.achieved_qty !== null ? `${t.achieved_qty}${t.unit ? ` ${t.unit}` : ""}` : ""}
                        </div>
                        {t.note && <div className="text-xs text-slate-500 mt-1">&ldquo;{t.note}&rdquo;</div>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <StatusDot tone={tone}>{word}</StatusDot>
                        <button
                          type="button"
                          aria-label={`Delete target: ${t.title}`}
                          title="Delete"
                          disabled={busy}
                          onClick={() => confirm(`Delete the target "${t.title}"?`) && run(() => deleteTargetAction(t.id))}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-[var(--hover)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
