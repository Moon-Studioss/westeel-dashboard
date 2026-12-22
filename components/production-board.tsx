import Link from "next/link";
import { StatTile, StatusDot, shortDate } from "@/components/page-kit";
import { ACTIVITIES } from "@/lib/rules/projects";
import { DELAY_REASON_LABELS } from "@/lib/projects/types";
import type { ProductionRow } from "@/lib/production/queries";

const card = "glass-panel rounded-2xl overflow-hidden";

export function projectState(r: ProductionRow) {
  if (r.is_delayed) return { tone: "bad", word: "Delayed" } as const;
  if (r.behind.length) return { tone: "warn", word: "Behind plan" } as const;
  return { tone: "good", word: "On track" } as const;
}

/** Why a project is late: this week's update first, else the last delay noted in daily progress. */
function cause(r: ProductionRow) {
  const u = r.update?.delay_reason ? r.update : null;
  if (u) return { label: DELAY_REASON_LABELS[u.delay_reason!], note: u.delay_note, from: `Weekly update, ${shortDate(u.week_start)}` };
  if (r.lastDelay) return { label: r.lastDelay.reason ? DELAY_REASON_LABELS[r.lastDelay.reason] : "Delay noted", note: r.lastDelay.note, from: `Daily progress, ${shortDate(r.lastDelay.date)}` };
  return null;
}

/**
 * Plan against tons done for every active project, this week's reporting and the delayed projects with their causes.
 * Shared by the owner's Production page and the Project Manager's My Work.
 */
export function ProductionBoard({ rows, weekStart, today, link }: { rows: ProductionRow[]; weekStart: string; today: string; link?: "admin" | "employee" }) {
  const late = rows.filter((r) => r.is_delayed || r.behind.length);
  const updated = rows.filter((r) => r.updatedThisWeek).length;
  const drawings = rows.reduce((s, r) => s + r.drawingsPending, 0);
  const incidents = rows.reduce((s, r) => s + r.incidentsThisMonth, 0);
  const daysSoFar = Math.min(6, Math.round((Date.parse(today) - Date.parse(weekStart)) / 86_400_000) + 1);
  const saturday = new Date(Date.parse(`${weekStart}T00:00:00Z`) + 5 * 86_400_000).toISOString().slice(0, 10);
  const href = (id: string) => (link === "admin" ? `/x9admin/projects/${id}` : link === "employee" ? `/employee/weekly-update` : null);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Behind plan or delayed" value={late.length} note={`of ${rows.length} active ${rows.length === 1 ? "project" : "projects"}`} tone={late.length ? "bad" : undefined} />
        <StatTile label="Weekly updates in" value={`${updated} of ${rows.length}`} note={`Due ${shortDate(saturday)}, 12 noon`} tone={updated < rows.length && today >= saturday ? "warn" : undefined} />
        <StatTile label="Drawings waiting approval" value={drawings} note={drawings ? "Work cannot start on these" : "Nothing waiting"} tone={drawings ? "warn" : undefined} />
        <StatTile label="Safety incidents this month" value={incidents} note="From daily progress" tone={incidents ? "bad" : undefined} />
      </div>

      <section className={card} aria-labelledby="production-plan">
        <div className="p-5 pb-3">
          <h2 id="production-plan" className="text-lg font-semibold text-slate-900">Planned and done</h2>
          <p className="text-sm text-slate-500">Tons done against tons the plan says should be done by today</p>
        </div>
        {rows.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">No active projects.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-5 font-normal">Project</th>
                  <th className="py-3 px-3 font-normal">Complete</th>
                  {ACTIVITIES.map((a) => <th key={a.key} className="py-3 px-3 font-normal">{a.label}</th>)}
                  <th className="py-3 px-3 font-normal">This week</th>
                  <th className="py-3 px-5 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = projectState(r);
                  const to = href(r.id);
                  return (
                    <tr key={r.id} className="border-t border-[var(--line)] align-top">
                      <td className="py-3 px-5">
                        {to ? <Link href={to} className="text-slate-900 hover:underline">{r.name}</Link> : <span className="text-slate-900">{r.name}</span>}
                        <div className="text-xs text-slate-500 tabular-nums">{r.code} · {r.steel_tons !== null ? `${r.steel_tons} MT` : "Steel weight not set"}</div>
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        {r.update ? (
                          <>
                            <div className="text-slate-900">{r.update.percent_complete}%</div>
                            <div className="text-xs text-slate-500">{r.updatedThisWeek ? "This week" : `Week of ${shortDate(r.update.week_start)}`}</div>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">No update yet</span>
                        )}
                      </td>
                      {ACTIVITIES.map(({ key }) => {
                        const planned = r.planned[key];
                        const behind = r.behind.includes(key);
                        return (
                          <td key={key} className="py-3 px-3 tabular-nums whitespace-nowrap">
                            <div className="text-slate-900">{r.done[key]} MT</div>
                            <div className="text-xs">
                              {planned === null ? (
                                <span className="text-slate-400">No plan</span>
                              ) : (
                                <StatusDot tone={behind ? "bad" : "good"}>{planned} planned</StatusDot>
                              )}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                        <div className="text-slate-900">{r.week.fabricated} fab · {r.week.erected} erected</div>
                        <div className="text-xs">
                          <StatusDot tone={r.week.days.length < daysSoFar ? "warn" : "good"}>
                            Reported {r.week.days.length} of {daysSoFar} {daysSoFar === 1 ? "day" : "days"}
                          </StatusDot>
                        </div>
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <StatusDot tone={s.tone}>{s.word}</StatusDot>
                        {r.done.rework > 0 && <div className="text-xs text-slate-500 mt-0.5">{r.done.rework} MT reworked</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={card} aria-labelledby="late-projects">
        <h2 id="late-projects" className="p-5 pb-3 text-lg font-semibold text-slate-900">Delayed projects and why</h2>
        {late.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">Every active project is on plan.</p>
        ) : (
          <ul>
            {late.map((r) => {
              const c = cause(r);
              const s = projectState(r);
              return (
                <li key={r.id} className="px-5 py-3 border-t border-[var(--line)] flex flex-wrap items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-900">{r.name}</div>
                    <div className="text-xs text-slate-500">
                      {r.code} · finish planned {shortDate(r.planned_completion_date)}
                      {r.behind.length > 0 && ` · behind on ${r.behind.map((k) => ACTIVITIES.find((a) => a.key === k)!.label.toLowerCase()).join(", ")}`}
                    </div>
                    {c ? (
                      <div className="text-xs text-slate-600 mt-1">
                        <span className="text-slate-900">{c.label}</span>
                        {c.note ? `: ${c.note}` : ""} <span className="text-slate-400">({c.from})</span>
                      </div>
                    ) : (
                      <div className="text-xs mt-1"><StatusDot tone="warn">No cause given yet</StatusDot></div>
                    )}
                  </div>
                  <span className="text-xs shrink-0"><StatusDot tone={s.tone}>{s.word}</StatusDot></span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
