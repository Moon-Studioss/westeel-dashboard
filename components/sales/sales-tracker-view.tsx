"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  SalesPeriodPreset,
  SalesTrackerEnquiryInput,
  computeSalesTrackerMetrics,
  getPeriodDateRange,
} from "@/lib/rules/sales";
import { getIstDateString } from "@/lib/rules/alerts";
import { StatusTabs, shortDate } from "@/components/page-kit";

interface SalesTrackerViewProps {
  enquiries: SalesTrackerEnquiryInput[];
  isDirector?: boolean;
  defaultPreset?: SalesPeriodPreset;
}

const panel = "glass-panel rounded-2xl p-5";
const panelTitle = "text-sm font-medium text-slate-900";

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-semibold text-slate-900 mt-1 tabular-nums truncate">{value}</div>
    </div>
  );
}

export function SalesTrackerView({ enquiries, isDirector = true, defaultPreset = "this_month" }: SalesTrackerViewProps) {
  const todayIst = getIstDateString();

  // Period preset (Rule S6)
  const [preset, setPreset] = useState<SalesPeriodPreset>(defaultPreset);
  const [customStart, setCustomStart] = useState<string>(todayIst);
  const [customEnd, setCustomEnd] = useState<string>(todayIst);

  const dateRange = useMemo(() => getPeriodDateRange(preset, new Date(), customStart, customEnd), [preset, customStart, customEnd]);

  // Rules S7 to S10
  const metrics = useMemo(() => computeSalesTrackerMetrics(enquiries, dateRange, todayIst), [enquiries, dateRange, todayIst]);
  const { activity, funnel, average_sales_cycle_days, breakdown_by_salesperson, breakdown_by_source, breakdown_by_lost_reason, finalised_projects } = metrics;

  const formatRupees = (amount: number | null | undefined) => {
    if (amount === null || amount === undefined || isNaN(amount)) return "₹0";
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
  };

  const presets: { key: SalesPeriodPreset; label: string }[] = [
    { key: "this_month", label: "This month" },
    { key: "last_month", label: "Last month" },
    { key: "this_quarter", label: "This quarter" },
    { key: "this_fy", label: "This FY" },
    { key: "last_fy", label: "Last FY" },
    { key: "custom", label: "Custom" },
  ];

  // Cohort funnel (Rule S7.2): progression steps in the accent colour, outcomes in grey
  const funnelRows = [
    { label: "Leads received", step: funnel.leads_received, color: "var(--series-in)" },
    { label: "Had a meeting", step: funnel.with_meeting, color: "var(--series-in)" },
    { label: "Quoted", step: funnel.quoted, color: "var(--series-in)" },
    { label: "Won", step: funnel.won, color: "var(--series-in)" },
    { label: "Lost", step: funnel.lost, color: "var(--muted)" },
    { label: "Still open", step: funnel.still_open, color: "var(--muted)" },
  ];

  const emptyLine = (text: string) => <p className="text-sm text-slate-500 py-6 text-center">{text}</p>;
  const th = "py-2 font-medium";

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <StatusTabs label="Period" value={preset} onChange={setPreset} tabs={presets} />
        <div className="lg:ml-auto text-sm text-slate-500 tabular-nums">
          {shortDate(dateRange.startDate)} – {shortDate(dateRange.endDate)}
        </div>
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 text-slate-600">
            From
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="h-10 px-3 rounded-xl" />
          </label>
          <label className="flex items-center gap-2 text-slate-600">
            To
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="h-10 px-3 rounded-xl" />
          </label>
        </div>
      )}

      {/* Activity in the period (Rule S7.1) and average sales cycle (Rule S8) */}
      <div className={panel}>
        <div className={`${panelTitle} mb-4`}>Activity</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5">
          <Figure label="Leads received" value={activity.leads_received} />
          <Figure label="Meetings held" value={activity.meetings_held} />
          <Figure label="Quotes sent" value={activity.enquiries_quoted} />
          <Figure label="Quoted value (ex-GST)" value={formatRupees(activity.quotation_value_sent)} />
          <Figure label="Projects won" value={activity.projects_finalised} />
          <Figure label="Won value (ex-GST)" value={formatRupees(activity.total_win_value)} />
          <Figure label="Leads lost" value={activity.leads_lost} />
          <Figure label="Average days to close" value={average_sales_cycle_days !== null ? `${average_sales_cycle_days} days` : "—"} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${panel} space-y-4`}>
          <div className="flex items-baseline justify-between gap-2">
            <div className={panelTitle}>Funnel for leads received in this period</div>
            <div className="text-xs text-slate-500 tabular-nums">{funnel.cohort_size} leads</div>
          </div>
          {funnel.cohort_size === 0 ? (
            emptyLine("No leads received in this period.")
          ) : (
            <ul className="space-y-3">
              {funnelRows.map(({ label, step, color }) => (
                <li key={label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-600">{label}</span>
                    <span className="text-slate-900 font-medium tabular-nums">
                      {step.count} <span className="text-slate-400 font-normal">· {step.percentage}%</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--hover)]">
                    <div className="h-full rounded-full" style={{ width: `${step.percentage}%`, background: color }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {funnel.is_small_sample && funnel.cohort_size > 0 && (
            <p className="text-xs text-slate-500">Fewer than 5 leads, so read the percentages with the counts.</p>
          )}
        </div>

        <div className={`${panel} space-y-2`}>
          <div className={panelTitle}>By salesperson</div>
          {breakdown_by_salesperson.length === 0 ? (
            emptyLine("No sales activity in this period.")
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className={th}>Salesperson</th>
                    <th className={`${th} text-right`}>Leads</th>
                    <th className={`${th} text-right`}>Meetings</th>
                    <th className={`${th} text-right`}>Won</th>
                    <th className={`${th} text-right`}>Won value</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown_by_salesperson.map((sp) => (
                    <tr key={sp.salesperson_id} className="border-t border-[var(--line)]">
                      <td className="py-2.5 text-slate-900 truncate max-w-[160px]">{sp.salesperson_name}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{sp.leads_received}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{sp.meetings_held}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{sp.projects_won}</td>
                      <td className="py-2.5 text-right text-slate-900 font-medium tabular-nums">{formatRupees(sp.win_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`${panel} space-y-2`}>
          <div className={panelTitle}>By lead source</div>
          {breakdown_by_source.length === 0 ? (
            emptyLine("No leads received in this period.")
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className={th}>Source</th>
                    <th className={`${th} text-right`}>Leads</th>
                    <th className={`${th} text-right`}>Won</th>
                    <th className={`${th} text-right`}>Win rate</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown_by_source.map((src) => (
                    <tr key={src.source_id} className="border-t border-[var(--line)]">
                      <td className="py-2.5 text-slate-900 truncate max-w-[160px]">{src.source_name}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{src.leads_count}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{src.won_count}</td>
                      <td className="py-2.5 text-right text-slate-900 font-medium tabular-nums">{src.win_rate_percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`${panel} space-y-2`}>
          <div className={panelTitle}>Why leads were lost</div>
          {breakdown_by_lost_reason.length === 0 ? (
            emptyLine("No leads lost in this period.")
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className={th}>Reason</th>
                    <th className={`${th} text-right`}>Leads</th>
                    <th className={`${th} text-right`}>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown_by_lost_reason.map((lr) => (
                    <tr key={lr.reason_id} className="border-t border-[var(--line)]">
                      <td className="py-2.5 text-slate-900 truncate max-w-[200px]">{lr.reason_name}</td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums">{lr.count}</td>
                      <td className="py-2.5 text-right text-slate-900 font-medium tabular-nums">{lr.percentage_of_lost}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className={`${panel} space-y-2`}>
        <div className="flex items-baseline justify-between gap-2">
          <div className={panelTitle}>Projects won</div>
          {finalised_projects.length > 0 && <div className="text-xs text-slate-500 tabular-nums">{formatRupees(activity.total_win_value)} ex-GST</div>}
        </div>
        {finalised_projects.length === 0 ? (
          emptyLine("No projects won in this period.")
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr>
                  <th className={th}>Won on</th>
                  <th className={th}>Customer</th>
                  <th className={th}>Requirement</th>
                  <th className={th}>Salesperson</th>
                  <th className={th}>Project</th>
                  <th className={`${th} text-right`}>Days to close</th>
                  <th className={`${th} text-right`}>Value (ex-GST)</th>
                </tr>
              </thead>
              <tbody>
                {finalised_projects.map((fp) => (
                  <tr key={fp.enquiry_id} className="border-t border-[var(--line)]">
                    <td className="py-2.5 text-slate-600 whitespace-nowrap tabular-nums">{shortDate(fp.won_at)}</td>
                    <td className="py-2.5 text-slate-900 whitespace-nowrap">{fp.customer_name}</td>
                    <td className="py-2.5 text-slate-600 max-w-[220px] truncate">{fp.enquiry_title}</td>
                    <td className="py-2.5 text-slate-600 whitespace-nowrap">{fp.salesperson_name}</td>
                    <td className="py-2.5 whitespace-nowrap">
                      {fp.project_code ? (
                        isDirector ? (
                          <Link href={`/x9admin/projects/${fp.project_id}`} className="text-slate-900 hover:underline">
                            {fp.project_code}
                          </Link>
                        ) : (
                          <span className="text-slate-900">{fp.project_code}</span>
                        )
                      ) : (
                        <span className="text-slate-400">No project yet</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-slate-600 tabular-nums">{fp.sales_cycle_days}</td>
                    <td className="py-2.5 text-right text-slate-900 font-medium tabular-nums">{formatRupees(fp.win_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
