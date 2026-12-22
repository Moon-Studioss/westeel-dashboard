"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PayablesOverviewData,
  BillsExportData,
  PaymentMode,
} from "@/lib/costs/types";
import { createBillPaymentAction } from "@/lib/costs/actions";
import { requestPaymentApprovalAction } from "@/lib/accounts/actions";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import { generateCsvText, downloadCsvInBrowser } from "@/lib/costs/csv";
import { AlertTriangle, CheckCircle2, Search, Download, IndianRupee, Loader2, Check, X, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatTile, StatusTabs, shortDate } from "@/components/page-kit";

interface PayablesClientProps {
  overviewData: PayablesOverviewData;
  exportData: BillsExportData;
  isDirector: boolean;
  isAccounts?: boolean;
  /** Buttons for adding bills and expenses, shown in the header. */
  actions?: React.ReactNode;
  /** Owner's limit in paise; payments above it need an approval (not for the owner). */
  paymentLimitPaise?: number | null;
  approvals?: Array<{ bill_id: string; status: string; amount: number }>;
}

export function PayablesClient({
  overviewData,
  exportData,
  isDirector,
  isAccounts = false,
  actions,
  paymentLimitPaise = null,
  approvals = [],
}: PayablesClientProps) {
  const router = useRouter();
  const canRecordPayment = isDirector || isAccounts;

  const [activeTab, setActiveTab] = useState<"overdue" | "projects" | "upcoming" | "payments">("overdue");
  const [searchQuery, setSearchQuery] = useState("");

  // Record Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedBillForPayment, setSelectedBillForPayment] = useState<{
    billId: string;
    billNumber: string;
    projectId: string;
    projectCode: string;
    projectName: string;
    vendorName: string;
    totalPaise: number;
    settledPaise: number;
    outstandingPaise: number;
  } | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [paymentDate, setPaymentDate] = useState(todayStr);
  const [paymentAmountPaid, setPaymentAmountPaid] = useState("");
  const [paymentTdsAmount, setPaymentTdsAmount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("bank_transfer");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filtered lists
  const query = searchQuery.toLowerCase().trim();

  const filteredOverdueBills = useMemo(() => {
    return overviewData.overdueBills.filter((b) => {
      if (!query) return true;
      return (
        b.billNumber.toLowerCase().includes(query) ||
        b.vendorName.toLowerCase().includes(query) ||
        b.projectCode.toLowerCase().includes(query) ||
        b.projectName.toLowerCase().includes(query)
      );
    });
  }, [overviewData.overdueBills, query]);

  const filteredProjects = useMemo(() => {
    return overviewData.projects.filter((p) => {
      if (!query) return true;
      return (
        p.projectCode.toLowerCase().includes(query) ||
        p.projectName.toLowerCase().includes(query)
      );
    });
  }, [overviewData.projects, query]);

  const filteredUpcomingBills = useMemo(() => {
    return overviewData.upcomingBills.filter((b) => {
      if (!query) return true;
      return (
        b.billNumber.toLowerCase().includes(query) ||
        b.vendorName.toLowerCase().includes(query) ||
        b.projectCode.toLowerCase().includes(query) ||
        b.projectName.toLowerCase().includes(query)
      );
    });
  }, [overviewData.upcomingBills, query]);

  const filteredPayments = useMemo(() => {
    return overviewData.recentPayments.filter((p) => {
      if (!query) return true;
      return (
        p.billNumber.toLowerCase().includes(query) ||
        p.vendorName.toLowerCase().includes(query) ||
        p.projectCode.toLowerCase().includes(query) ||
        p.projectName.toLowerCase().includes(query) ||
        (p.reference && p.reference.toLowerCase().includes(query))
      );
    });
  }, [overviewData.recentPayments, query]);

  // CSV Export Handlers
  function handleExportBillsCsv() {
    const headers = [
      "Bill #",
      "Project Code",
      "Project Name",
      "Category",
      "Vendor",
      "Order Description",
      "Bill Type",
      "Bill Date",
      "Due Date",
      "Amount Ex-GST (₹)",
      "GST (₹)",
      "Total Amount (₹)",
      "Settled (₹)",
      "Outstanding (₹)",
      "Status",
      "Notes",
    ];

    const rows = exportData.billRows.map((b) => [
      b.bill_number,
      b.project_code,
      b.project_name,
      b.category,
      b.vendor_name,
      b.order_desc,
      b.bill_type,
      b.bill_date,
      b.due_date,
      b.amount_excl_gst,
      b.gst_amount,
      b.total_amount,
      b.settled_amount,
      b.outstanding_amount,
      b.status,
      b.note,
    ]);

    const csvContent = generateCsvText(headers, rows);
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadCsvInBrowser(`westeel_bills_${dateStr}.csv`, csvContent);
  }

  function handleExportPaymentsCsv() {
    const headers = [
      "Payment Date",
      "Project Code",
      "Project Name",
      "Bill #",
      "Vendor",
      "Amount Paid (Cash ₹)",
      "TDS Amount (₹)",
      "Payment Mode",
      "Reference",
      "Notes",
    ];

    const rows = exportData.paymentRows.map((p) => [
      p.payment_date,
      p.project_code,
      p.project_name,
      p.bill_number,
      p.vendor_name,
      p.amount_paid,
      p.tds_amount,
      p.mode,
      p.reference,
      p.note,
    ]);

    const csvContent = generateCsvText(headers, rows);
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadCsvInBrowser(`westeel_bill_payments_${dateStr}.csv`, csvContent);
  }

  // Record Payment
  function openPaymentModalForBill(bill: {
    billId: string;
    billNumber: string;
    projectId: string;
    projectCode: string;
    projectName: string;
    vendorName: string;
    totalPaise: number;
    settledPaise: number;
    outstandingPaise: number;
  }) {
    setSelectedBillForPayment(bill);
    setPaymentDate(todayStr);
    setPaymentAmountPaid((bill.outstandingPaise / 100).toFixed(2));
    setPaymentTdsAmount("0");
    setPaymentMode("bank_transfer");
    setPaymentRef("");
    setPaymentNote("");
    setActionError(null);
    setIsPaymentModalOpen(true);
  }

  async function handleRecordPaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBillForPayment || !canRecordPayment) return;
    setIsSubmitting(true);
    setActionError(null);

    const paidVal = parseFloat(paymentAmountPaid);
    const tdsVal = parseFloat(paymentTdsAmount || "0");

    if (isNaN(paidVal) || paidVal <= 0) {
      setActionError("Amount paid must be greater than 0");
      setIsSubmitting(false);
      return;
    }

    const totalSettlingPaise = rupeesToPaise(paidVal) + rupeesToPaise(isNaN(tdsVal) ? 0 : tdsVal);
    if (totalSettlingPaise > selectedBillForPayment.outstandingPaise) {
      setActionError(
        `Total settlement (Paid + TDS = ${formatPaise(
          totalSettlingPaise
        )}) exceeds outstanding balance (${formatPaise(selectedBillForPayment.outstandingPaise)})`
      );
      setIsSubmitting(false);
      return;
    }

    const res = await createBillPaymentAction({
      billId: selectedBillForPayment.billId,
      projectId: selectedBillForPayment.projectId,
      paymentDate,
      amountPaid: paidVal,
      tdsAmount: isNaN(tdsVal) ? 0 : tdsVal,
      mode: paymentMode,
      reference: paymentRef.trim() || null,
      note: paymentNote.trim() || null,
    });

    setIsSubmitting(false);
    if (res.error) {
      setActionError(res.error);
    } else {
      setIsPaymentModalOpen(false);
      setSelectedBillForPayment(null);
      router.refresh();
    }
  }

  const { metrics } = overviewData;

  const billApproval = selectedBillForPayment ? approvals.find((a) => a.bill_id === selectedBillForPayment.billId && (a.status === "pending" || a.status === "approved")) : undefined;
  const paidPaise = Number.isFinite(parseFloat(paymentAmountPaid)) ? rupeesToPaise(parseFloat(paymentAmountPaid)) : 0;
  const overLimit = !isDirector && !!paymentLimitPaise && paidPaise > paymentLimitPaise;
  const approvedEnough = billApproval?.status === "approved" && rupeesToPaise(billApproval.amount) >= paidPaise;
  const needsApproval = overLimit && !approvedEnough;

  async function handleAskApproval() {
    if (!selectedBillForPayment) return;
    setIsSubmitting(true);
    setActionError(null);
    const res = await requestPaymentApprovalAction({ billId: selectedBillForPayment.billId, amount: parseFloat(paymentAmountPaid), note: paymentNote.trim() || undefined });
    setIsSubmitting(false);
    if (res.error) setActionError(res.error);
    else {
      setIsPaymentModalOpen(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payables"
        summary={
          metrics.totalPayablePaise === 0
            ? "Nothing owed right now"
            : `${formatPaise(metrics.totalPayablePaise)} owed to vendors${
                metrics.totalOverduePaise > 0 ? ` · ${formatPaise(metrics.totalOverduePaise)} overdue across ${overviewData.overdueBills.length} ${overviewData.overdueBills.length === 1 ? "bill" : "bills"}` : ""
              }`
        }
        action={
          <>
            {actions}
            <button onClick={handleExportBillsCsv} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Bills</span>
            </button>
            <button onClick={handleExportPaymentsCsv} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Payments</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Owed to vendors" value={formatPaise(metrics.totalPayablePaise)} note={`${formatPaise(metrics.currentPaise)} not yet due`} />
        <StatTile
          label="Overdue"
          value={formatPaise(metrics.totalOverduePaise)}
          tone={metrics.totalOverduePaise > 0 ? "bad" : undefined}
          note={overviewData.overdueBills.length ? `${overviewData.overdueBills.length} ${overviewData.overdueBills.length === 1 ? "bill" : "bills"} past due` : "None past due"}
        />
        <StatTile label="Due in 7 days" value={formatPaise(metrics.dueWithin7DaysPaise)} tone={metrics.dueWithin7DaysPaise > 0 ? "warn" : undefined} note="Cash needed this week" />
        <StatTile label="Due in 30 days" value={formatPaise(metrics.dueWithin30DaysPaise)} note="Cash needed this month" />
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <div className="text-sm font-medium text-slate-900 mb-3">Overdue by age</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            ["1–30 days", metrics.bucket1_30Paise],
            ["31–60 days", metrics.bucket31_60Paise],
            ["61–90 days", metrics.bucket61_90Paise],
            ["Over 90 days", metrics.bucketOver90Paise],
          ].map(([label, paise]) => (
            <div key={label as string}>
              <div className="text-xs text-slate-500">{label as string}</div>
              <div className={`text-base font-medium mt-1 tabular-nums ${(paise as number) > 0 ? "text-rose-600" : "text-slate-900"}`}>{formatPaise(paise as number)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <StatusTabs
          label="View"
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { key: "overdue", label: "Overdue", count: overviewData.overdueBills.length },
            { key: "upcoming", label: "Upcoming", count: overviewData.upcomingBills.length },
            { key: "projects", label: "By project", count: overviewData.projects.length },
            { key: "payments", label: "Recent payments", count: overviewData.recentPayments.length },
          ]}
        />
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <label htmlFor="payables-search" className="sr-only">Search</label>
          <input
            id="payables-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search vendor, bill or project"
            className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
          />
        </div>
      </div>

      {activeTab === "overdue" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredOverdueBills.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title={searchQuery ? "No overdue bills match" : "Nothing overdue"} text={searchQuery ? undefined : "Every vendor bill is paid or still within its terms."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Bill</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-5 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOverdueBills.map((b) => (
                    <tr key={b.billId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <div className="font-medium text-slate-900 tabular-nums">{b.billNumber}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{b.vendorName}</div>
                      </td>
                      <td className="py-4 px-4">
                        <Link href={`/x9admin/projects/${b.projectId}?tab=orders`} className="text-slate-700 hover:underline">
                          {b.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{b.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                        <div className="text-slate-600">{shortDate(b.dueDate)}</div>
                        <div className="text-xs text-rose-600 mt-0.5">{b.daysOverdue} days overdue</div>
                      </td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(b.totalPaise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(b.settledPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-rose-600 tabular-nums">{formatPaise(b.outstandingPaise)}</td>
                      <td className="py-4 px-5 text-right">
                        {canRecordPayment && (
                          <button onClick={() => openPaymentModalForBill(b)} className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer">
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "upcoming" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredUpcomingBills.length === 0 ? (
            <EmptyState title={searchQuery ? "No upcoming bills match" : "No bills coming due"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Bill</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-5 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUpcomingBills.map((b) => (
                    <tr key={b.billId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <div className="font-medium text-slate-900 tabular-nums">{b.billNumber}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{b.vendorName}</div>
                      </td>
                      <td className="py-4 px-4">
                        <Link href={`/x9admin/projects/${b.projectId}?tab=orders`} className="text-slate-700 hover:underline">
                          {b.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{b.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                        <div className="text-slate-600">{shortDate(b.dueDate)}</div>
                        <div className="text-xs text-slate-500 mt-0.5">in {b.daysUntilDue} {b.daysUntilDue === 1 ? "day" : "days"}</div>
                      </td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(b.totalPaise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(b.settledPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-slate-900 tabular-nums">{formatPaise(b.outstandingPaise)}</td>
                      <td className="py-4 px-5 text-right">
                        {canRecordPayment && (
                          <button onClick={() => openPaymentModalForBill(b)} className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer">
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "projects" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredProjects.length === 0 ? (
            <EmptyState title={searchQuery ? "No projects match" : "No vendor bills yet"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Project</th>
                    <th className="py-3 px-4">Bills</th>
                    <th className="py-3 px-4 text-right">Billed</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4 text-right">Overdue</th>
                    <th className="w-10" aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((p) => (
                    <tr key={p.projectId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <Link href={`/x9admin/projects/${p.projectId}?tab=orders`} className="font-medium text-slate-900 hover:underline">
                          {p.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{p.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 tabular-nums">{p.billsCount}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(p.totalBilledPaise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(p.totalSettledPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-slate-900 tabular-nums">{formatPaise(p.totalOutstandingPaise)}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-rose-600">{p.totalOverduePaise > 0 ? formatPaise(p.totalOverduePaise) : <span className="text-slate-400">—</span>}</td>
                      <td className="py-4 pr-4">
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "payments" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredPayments.length === 0 ? (
            <EmptyState title={searchQuery ? "No payments match" : "No payments recorded yet"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Paid on</th>
                    <th className="py-3 px-4">Bill</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">TDS</th>
                    <th className="py-3 px-5 text-right">Settled</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((p) => (
                    <tr key={p.paymentId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5 text-slate-600 whitespace-nowrap tabular-nums">{shortDate(p.paymentDate)}</td>
                      <td className="py-4 px-4">
                        <div className="text-slate-900 tabular-nums">{p.billNumber}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{p.vendorName}</div>
                      </td>
                      <td className="py-4 px-4">
                        <Link href={`/x9admin/projects/${p.projectId}?tab=orders`} className="text-slate-700 hover:underline">
                          {p.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{p.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600">
                        <div className="capitalize">{p.mode.replace("_", " ")}</div>
                        {p.reference && <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[140px]">{p.reference}</div>}
                      </td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(p.amountPaidPaise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{p.tdsAmountPaise > 0 ? formatPaise(p.tdsAmountPaise) : <span className="text-slate-400">—</span>}</td>
                      <td className="py-4 px-5 text-right font-medium text-slate-900 tabular-nums">{formatPaise(p.amountPaidPaise + p.tdsAmountPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {isPaymentModalOpen && selectedBillForPayment && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <IndianRupee className="w-5 h-5 text-emerald-400" />
                  Record Bill Payment
                </h3>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="p-5 space-y-4">
              {actionError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Bill Details Summary Card */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Bill Number:</span>
                  <span className="font-mono font-bold text-slate-200">
                    {selectedBillForPayment.billNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Vendor:</span>
                  <span className="text-slate-200">{selectedBillForPayment.vendorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Project:</span>
                  <span className="text-slate-200">
                    {selectedBillForPayment.projectCode} — {selectedBillForPayment.projectName}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1 text-[11px]">
                  <span className="text-slate-400">Total Bill (with GST):</span>
                  <span className="font-mono text-slate-200">
                    {formatPaise(selectedBillForPayment.totalPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Settled (Paid + TDS):</span>
                  <span className="font-mono text-emerald-400">
                    {formatPaise(selectedBillForPayment.settledPaise)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-xs text-amber-400">
                  <span>Outstanding:</span>
                  <span className="font-mono">
                    {formatPaise(selectedBillForPayment.outstandingPaise)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-emerald-400 focus:outline-none"
                    required
                  >
                    <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Amount Paid (₹ Cash) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={paymentAmountPaid}
                    onChange={(e) => setPaymentAmountPaid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    placeholder="0.00"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    TDS Deducted (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={paymentTdsAmount}
                    onChange={(e) => setPaymentTdsAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    placeholder="0.00"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    TDS is settled against bill liability
                  </p>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Bank Reference / UTR Number
                </label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                  placeholder="e.g., UTR-HDFC-202610189912"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Payment Note / Remarks
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-emerald-400 focus:outline-none"
                  placeholder="Optional internal remark"
                />
              </div>

              {overLimit && (
                <p role="status" className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs">
                  {billApproval?.status === "pending"
                    ? `Waiting for the owner to approve ${formatPaise(rupeesToPaise(billApproval.amount))}.`
                    : approvedEnough
                    ? `The owner approved up to ${formatPaise(rupeesToPaise(billApproval!.amount))}. You can record it.`
                    : `Payments above ${formatPaise(paymentLimitPaise!)} need the owner's approval first.`}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                {needsApproval ? (
                  <button
                    type="button"
                    onClick={handleAskApproval}
                    disabled={isSubmitting || billApproval?.status === "pending"}
                    className="px-5 py-2 rounded-xl btn-spatial-blue text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Ask owner to approve
                  </button>
                ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Record Payment</span>
                    </>
                  )}
                </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
