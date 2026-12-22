import { Suspense } from "react";
import { connection } from "next/server";
import { getProductionData } from "@/lib/production/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { WASTAGE_LIMIT_PCT } from "@/lib/rules/projects";
import { PageHeader, StatusDot } from "@/components/page-kit";
import { PageSkeleton } from "@/components/skeleton";
import { ProductionBoard } from "@/components/production-board";
import { WeeklyTonsChart } from "../overview-charts";

const kg = (v: number) => `${v.toLocaleString("en-IN")} kg`;

async function ProductionContent() {
  await connection();
  const today = getIstDateString();
  const { weekStart, rows, weekly } = await getProductionData(today);
  const late = rows.filter((r) => r.is_delayed || r.behind.length).length;
  const withLabour = rows.filter((r) => r.manDays > 0 || r.material);

  return (
    <div className="space-y-6">
      <PageHeader title="Production" summary={`${rows.length} active ${rows.length === 1 ? "project" : "projects"}${late ? ` · ${late} behind plan or delayed` : ""}`} />

      <ProductionBoard rows={rows} weekStart={weekStart} today={today} link="admin" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <WeeklyTonsChart weeks={weekly} />

        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="labour-material">
          <div className="p-5 pb-3">
            <h2 id="labour-material" className="text-lg font-semibold text-slate-900">Labour and material</h2>
            <p className="text-sm text-slate-500">Man-days from daily headcount; steel from the material register</p>
          </div>
          {withLabour.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">Nothing reported yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-5 font-normal">Project</th>
                    <th className="py-3 px-3 text-right font-normal">Man-days</th>
                    <th className="py-3 px-3 text-right font-normal">Per MT erected</th>
                    <th className="py-3 px-3 text-right font-normal">Steel issued</th>
                    <th className="py-3 px-5 text-right font-normal">Wastage</th>
                  </tr>
                </thead>
                <tbody>
                  {withLabour.map((r) => (
                    <tr key={r.id} className="border-t border-[var(--line)]">
                      <td className="py-3 px-5">
                        <div className="text-slate-900">{r.name}</div>
                        <div className="text-xs text-slate-500">{r.code}</div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{r.manDays}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{r.done.erected > 0 ? Math.round((r.manDays / r.done.erected) * 10) / 10 : "—"}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{r.material ? kg(r.material.issued) : "—"}</td>
                      <td className="py-3 px-5 text-right tabular-nums whitespace-nowrap">
                        {r.material?.pct == null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <>
                            <StatusDot tone={r.material.pct > WASTAGE_LIMIT_PCT ? "bad" : "good"}>{r.material.pct}%</StatusDot>
                            <div className="text-xs text-slate-500">{kg(r.material.unaccounted)} unaccounted</div>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="px-5 py-3 border-t border-[var(--line)] text-xs text-slate-500">Wastage above {WASTAGE_LIMIT_PCT}% of steel issued needs a check.</p>
        </section>
      </div>
    </div>
  );
}

export default function AdminProductionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductionContent />
    </Suspense>
  );
}
