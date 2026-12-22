import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getCollectionsOverviewData } from "@/lib/billing/queries";
import { getPayablesOverviewData, getPurchaseQueueData } from "@/lib/costs/queries";
import { getAccountsData, getMonthCloses, getPaymentApprovals } from "@/lib/accounts/queries";
import { lastMonths } from "@/lib/rules/accounts";
import { CloseStatus } from "@/components/close-status";
import { formatPaise } from "@/lib/money";
import { StatTile, StatusDot, shortDate } from "@/components/page-kit";
import { MoneyByAgeChart, MonthlyCashChart } from "@/app/admin/overview-charts";

const rupees = (paise: number) => formatPaise(paise, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const card = "glass-panel rounded-2xl overflow-hidden";
const head = "p-5 pb-3 flex items-baseline justify-between gap-3";
const more = "text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0";

/** The Accountant's daily screen: what to chase, what to pay, this month's close, and the money picture (no forecast, no profit). */
export async function AccountsWork({ today }: { today: string }) {
  const [collections, payables, orders, acc, approvals, closes] = await Promise.all([
    getCollectionsOverviewData(),
    getPayablesOverviewData(),
    getPurchaseQueueData(),
    getAccountsData(),
    getPaymentApprovals(),
    getMonthCloses(),
  ]);
  const r = collections.metrics;
  const p = payables.metrics;
  const chase = [...collections.overdueInvoices].sort((a, b) => b.daysOverdue - a.daysOverdue);
  const over30 = chase.filter((i) => i.daysOverdue > 30);
  const toPay = [...payables.overdueBills.map((b) => ({ ...b, late: true })), ...payables.upcomingBills.filter((b) => b.daysUntilDue <= 7).map((b) => ({ ...b, late: false }))];
  const approvalOf = (billId: string) => approvals.find((a) => a.bill_id === billId && (a.status === "pending" || a.status === "approved"));
  const openOrders = orders.filter((o) => o.fulfilment_status !== "fulfilled" && o.fulfilment_status !== "cancelled");
  const period = lastMonths(today, 2)[0];
  const close = closes.find((c) => c.month === period);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="To collect" value={rupees(r.totalReceivablePaise)} note={`${rupees(r.totalOverduePaise)} overdue`} />
        <StatTile label="Late over 30 days" value={rupees(over30.reduce((s, i) => s + i.outstandingPaise, 0))} note={`${over30.length} ${over30.length === 1 ? "invoice" : "invoices"} to chase`} tone={over30.length ? "bad" : undefined} />
        <StatTile label="To pay this week" value={rupees(p.totalOverduePaise + p.dueWithin7DaysPaise)} note={`${toPay.length} ${toPay.length === 1 ? "bill" : "bills"}`} tone={p.totalOverduePaise > 0 ? "warn" : undefined} />
        <StatTile label="POs not delivered" value={openOrders.length} note={`${openOrders.filter((o) => o.isTrouble).length} late or with an issue`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={card} aria-labelledby="chase">
          <div className={head}>
            <h2 id="chase" className="text-lg font-semibold text-slate-900">Chase these payments</h2>
            <Link href="/employee/invoices" className={more}>Invoices <ChevronRight className="w-4 h-4" /></Link>
          </div>
          {chase.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">Nothing overdue from customers.</p>
          ) : (
            <ul>
              {chase.slice(0, 6).map((i) => (
                <li key={i.invoiceId} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-900 truncate">{i.customerName || i.projectName}</div>
                    <div className="text-xs text-slate-500">{i.invoiceNumber} · {i.projectCode}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tabular-nums text-slate-900">{rupees(i.outstandingPaise)}</div>
                    <div className="text-xs"><StatusDot tone={i.daysOverdue > 30 ? "bad" : "warn"}>{i.daysOverdue} days late</StatusDot></div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="pay">
          <div className={head}>
            <h2 id="pay" className="text-lg font-semibold text-slate-900">Pay this week</h2>
            <Link href="/employee/bills" className={more}>Bills <ChevronRight className="w-4 h-4" /></Link>
          </div>
          {toPay.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">No bills due in the next 7 days.</p>
          ) : (
            <ul>
              {toPay.slice(0, 6).map((b) => {
                const a = approvalOf(b.billId);
                return (
                  <li key={b.billId} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="text-slate-900 truncate">{b.vendorName}</div>
                      <div className="text-xs text-slate-500">{b.billNumber} · {b.projectCode}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="tabular-nums text-slate-900">{rupees(b.outstandingPaise)}</div>
                      <div className="text-xs">
                        {a ? (
                          <StatusDot tone={a.status === "approved" ? "good" : "warn"}>{a.status === "approved" ? "Owner approved" : "Waiting for owner"}</StatusDot>
                        ) : (
                          <StatusDot tone={b.late ? "bad" : "neutral"}>{b.late ? "Overdue" : `Due ${shortDate(b.dueDate)}`}</StatusDot>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className={card} aria-labelledby="close">
        <div className={head}>
          <h2 id="close" className="text-lg font-semibold text-slate-900">
            Close {new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`))}
          </h2>
          <Link href="/employee/month-close" className={more}>Monthly close <ChevronRight className="w-4 h-4" /></Link>
        </div>
        <div className="px-5 pb-4">
          <CloseStatus period={period} close={close} today={today} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MonthlyCashChart months={acc.monthly} />
        <MoneyByAgeChart
          receivables={{
            total_receivable_paise: r.totalReceivablePaise,
            total_overdue_paise: r.totalOverduePaise,
            total_advances_paise: r.totalAdvancesPaise,
            current_paise: r.currentPaise,
            bucket1_30_paise: r.bucket1_30Paise,
            bucket31_60_paise: r.bucket31_60Paise,
            bucket61_90_paise: r.bucket61_90Paise,
            bucket_over90_paise: r.bucketOver90Paise,
            overdue_invoices_count: collections.overdueInvoices.length,
          }}
          payables={{
            total_payable_paise: p.totalPayablePaise,
            total_overdue_paise: p.totalOverduePaise,
            current_paise: p.currentPaise,
            bucket1_30_paise: p.bucket1_30Paise,
            bucket31_60_paise: p.bucket31_60Paise,
            bucket61_90_paise: p.bucket61_90Paise,
            bucket_over90_paise: p.bucketOver90Paise,
            overdue_bills_count: p.overdueBillsCount,
            due_within_7days_paise: p.dueWithin7DaysPaise,
            due_within_30days_paise: p.dueWithin30DaysPaise,
          }}
        />
      </div>

      <section className={card} aria-labelledby="billed">
        <h2 id="billed" className="p-5 pb-3 text-lg font-semibold text-slate-900">Billed and received by project</h2>
        {collections.projects.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">No invoices yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-5 font-normal">Project</th>
                  <th className="py-3 px-4 text-right font-normal">Invoiced</th>
                  <th className="py-3 px-4 text-right font-normal">Received</th>
                  <th className="py-3 px-4 text-right font-normal">To collect</th>
                  <th className="py-3 px-5 text-right font-normal">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {collections.projects.map((x) => (
                  <tr key={x.projectId} className="border-t border-[var(--line)]">
                    <td className="py-3 px-5">
                      <div className="text-slate-900">{x.projectName}</div>
                      <div className="text-xs text-slate-500">{[x.projectCode, x.customerName].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">{rupees(x.totalInvoicedPaise)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">{rupees(x.totalSettledPaise)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-900">{rupees(x.totalOutstandingPaise)}</td>
                    <td className="py-3 px-5 text-right tabular-nums text-rose-600">{x.totalOverduePaise ? rupees(x.totalOverduePaise) : <span className="text-slate-400">—</span>}</td>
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
