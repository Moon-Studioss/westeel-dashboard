import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight } from "lucide-react";
import { getOverviewBlock1Data } from "@/lib/overview/queries";
import { getCollectionsOverviewData } from "@/lib/billing/queries";
import { getAccountsData, getMonthCloses, getPaymentApprovals } from "@/lib/accounts/queries";
import { MARGIN_TARGET_PCT, lastMonths, marginTone, sumBy } from "@/lib/rules/accounts";
import { getAccountLimits } from "@/lib/settings/flags";
import { getIstDateString } from "@/lib/rules/alerts";
import { CloseStatus } from "@/components/close-status";
import { AccountLimits, PaymentApprovals } from "./owner-controls";
import { topParts } from "@/lib/overview/chart-parts";
import { formatPaise } from "@/lib/money";
import { EmptyState, PageHeader, StatTile, StatusDot, shortDate } from "@/components/page-kit";
import { PageSkeleton } from "@/components/skeleton";
import { DonutCard, MoneyByAgeChart, MonthlyCashChart } from "../overview-charts";

const rupees = (paise: number) => formatPaise(paise, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const dash = <span className="text-slate-400">—</span>;
const th = "py-3 px-4 text-right font-normal";

async function AccountsContent() {
  await connection();
  const [overview, collections, acc, approvals, closes, limits] = await Promise.all([
    getOverviewBlock1Data(),
    getCollectionsOverviewData(),
    getAccountsData(),
    getPaymentApprovals(),
    getMonthCloses(),
    getAccountLimits(),
  ]);
  const today = getIstDateString();
  const closing = lastMonths(today, 2)[0];
  const pending = approvals.filter((a) => a.status === "pending");
  const target = limits.fixedCostTarget ? limits.fixedCostTarget * 100 : null;
  const overTarget = target !== null && acc.fixedCosts > target;
  const { cash, receivables, payables } = overview;
  const billing = new Map(collections.projects.map((p) => [p.projectId, p]));
  const owedBy = topParts(
    [...sumBy(collections.projects, (p) => p.customerName || p.projectName, (p) => p.totalOutstandingPaise)].map(([label, value]) => ({ label, value }))
  );
  const net = cash.cash_on_hand_paise + receivables.total_receivable_paise - payables.total_payable_paise;
  const gst = acc.tax.gstOnSales - acc.tax.gstOnBills;
  const taxRows: [string, number][] = [
    ["GST on our invoices", acc.tax.gstOnSales],
    ["GST on vendor bills (input credit)", acc.tax.gstOnBills],
    ["TDS customers deducted (claim back)", acc.tax.tdsByCustomers],
    ["TDS we deducted from vendors (to deposit)", acc.tax.tdsOnVendors],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Accounts" summary={`${rupees(cash.cash_on_hand_paise)} in the bank · ${rupees(receivables.total_receivable_paise)} to collect · ${rupees(payables.total_payable_paise)} to pay`} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Cash in bank" value={rupees(cash.cash_on_hand_paise)} note={cash.as_of_date ? `As of ${shortDate(cash.as_of_date)}` : "No balance recorded yet"} tone={cash.is_stale ? "warn" : undefined} />
        <StatTile label="To collect" value={rupees(receivables.total_receivable_paise)} note={`${rupees(receivables.total_overdue_paise)} overdue`} />
        <StatTile label="To pay" value={rupees(payables.total_payable_paise)} note={`${rupees(payables.due_within_7days_paise)} due in 7 days`} />
        <StatTile label="Net after dues" value={rupees(net)} note="Bank + to collect − to pay" tone={net < 0 ? "bad" : undefined} />
      </div>

      {pending.length > 0 && <PaymentApprovals items={pending} />}

      <section className="glass-panel rounded-2xl p-5 space-y-5" aria-labelledby="this-month">
        <h2 id="this-month" className="text-lg font-semibold text-slate-900">{acc.monthLabel} so far</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <div className="text-xs text-slate-500">Invoiced this month</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{rupees(acc.revenue.month)}</div>
            <div className="text-xs text-slate-500 mt-1">{rupees(acc.revenue.fy)} this financial year · excl. GST</div>
          </div>
          <div className="sm:col-span-2 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-500">Fixed costs: salaries, rent, EMIs, office</span>
              <span className="text-slate-900 font-medium tabular-nums">
                {rupees(acc.fixedCosts)}
                {target !== null && <span className="text-slate-500 font-normal"> of {rupees(target)} target</span>}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--hover)]" role="img" aria-label={target ? `Fixed costs ${Math.round((acc.fixedCosts / target) * 100)}% of target` : "No target set"}>
              {target !== null && (
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (acc.fixedCosts / target) * 100)}%`, background: overTarget ? "var(--critical)" : "var(--ink)" }} />
              )}
            </div>
            <div className="text-xs">
              {target === null ? (
                <span className="text-slate-500">Set a target in Your limits below.</span>
              ) : overTarget ? (
                <span className="text-rose-600">Over target by {rupees(acc.fixedCosts - target)}</span>
              ) : (
                <span className="text-slate-500">{rupees(target - acc.fixedCosts)} left this month</span>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-[var(--line)] pt-4 space-y-2">
          <div className="text-sm font-medium text-slate-900">
            Closing {new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(new Date(`${closing}-01T00:00:00Z`))}: GST, TDS and books
          </div>
          <CloseStatus period={closing} close={closes.find((c) => c.month === closing)} today={today} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <MonthlyCashChart months={acc.monthly} />
        </div>
        <DonutCard title="Spend by category this year" parts={acc.spendByCategory} unit="excl. GST" empty="No vendor bills this financial year." money />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MoneyByAgeChart receivables={receivables} payables={payables} />
        <DonutCard title="Who owes us" parts={owedBy} unit="to collect" empty="Nobody owes us right now." money />
      </div>

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="project-money">
        <h2 id="project-money" className="p-5 pb-3 text-lg font-semibold text-slate-900">Project money</h2>
        {overview.project_money.length === 0 ? (
          <EmptyState title="No active projects" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-5 font-normal">Project</th>
                  <th className={th}>Contract</th>
                  <th className={th}>Invoiced</th>
                  <th className={th}>Received</th>
                  <th className={th}>To collect</th>
                  <th className={th}>Vendor cost so far</th>
                  <th className="py-3 px-5 font-normal">Forecast margin</th>
                </tr>
              </thead>
              <tbody>
                {overview.project_money.map((p) => {
                  const b = billing.get(p.id);
                  return (
                    <tr key={p.id} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <Link href={`/x9admin/projects/${p.id}`} className="font-medium text-slate-900 hover:underline">{p.name}</Link>
                        <div className="text-xs text-slate-500 mt-0.5">{[p.code, b?.customerName].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className="py-4 px-4 text-right tabular-nums text-slate-600">{p.contract_paise ? rupees(p.contract_paise) : dash}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-slate-600">{b ? rupees(b.totalInvoicedPaise) : dash}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-slate-600">{b ? rupees(b.totalSettledPaise) : dash}</td>
                      <td className="py-4 px-4 text-right tabular-nums font-medium text-slate-900">{b?.totalOutstandingPaise ? rupees(b.totalOutstandingPaise) : dash}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-slate-600">{p.cost_paise ? rupees(p.cost_paise) : dash}</td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        {p.forecast_margin_pct === null ? (
                          <span className="text-xs text-slate-500">{p.incomplete_reason}</span>
                        ) : (
                          <StatusDot tone={marginTone(p.forecast_margin_pct)}>
                            {p.forecast_margin_pct.toFixed(1)}%
                            <span className="text-slate-500"> · {rupees(p.forecast_profit_paise ?? 0)}</span>
                          </StatusDot>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-5 py-3 border-t border-[var(--line)] text-xs text-slate-500">
          Invoiced and received include GST. Margin is the forecast on contract value; target {MARGIN_TARGET_PCT}%.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="vendor-dues">
          <div className="p-5 pb-3 flex items-baseline justify-between gap-3">
            <h2 id="vendor-dues" className="text-lg font-semibold text-slate-900">What we owe vendors</h2>
            <Link href="/x9admin/payables" className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0">
              All bills <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          {acc.vendorDues.length === 0 ? (
            <EmptyState title="Nothing owed to vendors" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-5 font-normal">Vendor</th>
                    <th className={th}>Bills</th>
                    <th className={th}>Owed</th>
                    <th className="py-3 px-5 text-right font-normal">Overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {acc.vendorDues.slice(0, 8).map((v) => (
                    <tr key={v.vendor} className="border-t border-[var(--line)]">
                      <td className="py-3 px-5 text-slate-900">{v.vendor}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-600">{v.bills}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-900">{rupees(v.owed)}</td>
                      <td className="py-3 px-5 text-right tabular-nums text-rose-600">{v.overdue ? rupees(v.overdue) : dash}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {acc.vendorDues.length > 8 && <p className="px-5 py-3 border-t border-[var(--line)] text-xs text-slate-500">+{acc.vendorDues.length - 8} more vendors</p>}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-3" aria-labelledby="tax-month">
          <h2 id="tax-month" className="text-lg font-semibold text-slate-900">GST and TDS, {acc.monthLabel}</h2>
          <dl className="text-sm divide-y divide-[var(--line)]">
            {taxRows.map(([label, v]) => (
              <div key={label} className="py-2.5 flex justify-between gap-3">
                <dt className="text-slate-600">{label}</dt>
                <dd className="tabular-nums text-slate-900">{rupees(v)}</dd>
              </div>
            ))}
            <div className="py-2.5 flex justify-between gap-3 font-medium">
              <dt className="text-slate-900">{gst >= 0 ? "GST to pay" : "GST credit carried forward"}</dt>
              <dd className="tabular-nums text-slate-900">{rupees(Math.abs(gst))}</dd>
            </div>
          </dl>
          <p className="text-xs text-slate-500">Estimate from invoices, bills and payments entered here. Your CA&apos;s return is final.</p>
        </section>
      </div>

      <AccountLimits paymentLimit={limits.paymentLimit} fixedCostTarget={limits.fixedCostTarget} />

      <p className="text-xs text-slate-500">{cash.mandatory_label}</p>
    </div>
  );
}

export default function AdminAccountsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountsContent />
    </Suspense>
  );
}
