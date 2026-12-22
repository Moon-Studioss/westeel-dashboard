import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusDot } from "@/components/page-kit";
import { DailyTarget, targetState } from "@/lib/targets/types";
import type { ProductionRow } from "@/lib/production/queries";
import { tonsPercent } from "@/lib/rules/projects";
import { projectState } from "@/components/production-board";

const STATE = { met: ["good", "Met"], short: ["warn", "Short"], open: ["neutral", "Not filled"] } as const;
const STAGES = ["detailed", "fabricated", "erected"] as const;

/** What the owner checks first each day: the targets they set and the tons each project has moved. */
export function OverviewToday({ targets, active, targetsHref = "/x9admin/targets" }: { targets: DailyTarget[]; active: ProductionRow[]; targetsHref?: string }) {
  const met = targets.filter((t) => targetState(t) === "met").length;
  const people = [...new Set(targets.map((t) => t.assignee?.full_name ?? "Former login"))];

  return (
    <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
      <section className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby="today-targets">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 id="today-targets" className="text-lg font-semibold text-slate-900">Today&apos;s targets</h2>
            <p className="text-sm text-slate-500">{targets.length ? `${met} of ${targets.length} met` : "None set yet"}</p>
          </div>
          <Link href={targetsHref} className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">
            {targets.length ? "Open" : "Set targets"} <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        {people.map((name) => (
          <div key={name} className="space-y-2">
            <div className="text-xs text-slate-500">{name}</div>
            <ul className="space-y-2">
              {targets
                .filter((t) => (t.assignee?.full_name ?? "Former login") === name)
                .map((t) => {
                  const [tone, word] = STATE[targetState(t)];
                  return (
                    <li key={t.id} className="flex items-start justify-between gap-3 text-sm">
                      <span className="text-slate-900 min-w-0">
                        {t.title}
                        {t.target_qty !== null && (
                          <span className="text-slate-500 tabular-nums"> · {t.achieved_qty ?? 0} of {t.target_qty}{t.unit ? ` ${t.unit}` : ""}</span>
                        )}
                      </span>
                      <span className="text-xs shrink-0"><StatusDot tone={tone}>{word}</StatusDot></span>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </section>

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="today-production">
        <div className="p-5 pb-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="today-production" className="text-lg font-semibold text-slate-900">Production</h2>
            <Link href="/x9admin/production" className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">Plan and delays <ChevronRight className="w-4 h-4" /></Link>
          </div>
          <p className="text-sm text-slate-500">Tons done against each project&apos;s steel weight, from daily progress</p>
        </div>
        {active.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">No active projects.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr>
                  <th className="py-2 px-5">Project</th>
                  <th className="py-2 px-3">Steel</th>
                  {STAGES.map((k) => <th key={k} className="py-2 px-3 capitalize">{k}</th>)}
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {active.map((p) => (
                  <tr key={p.id} className="border-t border-[var(--line)]">
                    <td className="py-3 px-5">
                      <Link href={`/x9admin/projects/${p.id}`} className="font-medium text-slate-900 hover:underline">{p.name}</Link>
                      <div className="text-xs text-slate-500 tabular-nums">{p.code}</div>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-slate-600 whitespace-nowrap">{p.steel_tons !== null ? `${p.steel_tons} MT` : <span className="text-slate-400">Not set</span>}</td>
                    {STAGES.map((k) => {
                      const done = p.done[k];
                      const pct = tonsPercent(done, p.steel_tons);
                      return (
                        <td key={k} className="py-3 px-3 tabular-nums text-slate-600 whitespace-nowrap">
                          {done} MT{pct !== null && <span className="text-slate-400"> · {pct}%</span>}
                        </td>
                      );
                    })}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusDot tone={projectState(p).tone}>{projectState(p).word}</StatusDot>
                      {p.incidentsThisMonth ? <div className="text-xs text-rose-600 mt-0.5">{p.incidentsThisMonth} safety {p.incidentsThisMonth === 1 ? "incident" : "incidents"} this month</div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
