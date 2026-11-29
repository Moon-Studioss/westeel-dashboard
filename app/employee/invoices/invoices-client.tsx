"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CollectionsOverviewData } from "@/lib/billing/types";
import {
  createInvoiceAction,
  cancelInvoiceAction,
  createReceiptAction,
  allocateReceiptAction,
} from "@/lib/billing/actions";
import { formatPaise } from "@/lib/money";
import { generateCsvText, downloadCsvInBrowser } from "@/lib/billing/csv";
import { IndianRupee, Receipt, Plus, CheckCircle2, CreditCard, Download, Loader2, X, Ban } from "lucide-react";
import { EmptyState, PageHeader, StatTile, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";
import { BillingExportData } from "@/lib/billing/types";

function getDefaultDates() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const due = new Date(now.getTime() + 15 * 86400000).toISOString().slice(0, 10);
  return { today, due };
}

interface InvoicesClientProps {
  data: CollectionsOverviewData;
  activeProjects: Array<{ id: string; code: string; name: string }>;
  milestones: Array<{
    id: string;
    project_id: string;
    label: string;
    amount_excl_gst: number;
    expected_date: string;
  }>;
  invoices: Array<{
    id: string;
    project_id: string;
    project_code: string;
    project_name: string;
    invoice_number: string;
    invoice_date: string;
    due_date: string;
    amount_excl_gst: number;
    gst_amount: number;
    is_cancelled: boolean;
    total_paise: number;
    settled_paise: number;
    outstanding_paise: number;
    is_overdue: boolean;
    days_overdue: number;
  }>;
  exportRows: BillingExportData;
}

export function AccountsInvoicesClient({
  data,
  activeProjects,
  milestones,
  invoices,
  exportRows,
}: InvoicesClientProps) {
  const router = useRouter();
  const [defaultDates] = useState(getDefaultDates);
  const { metrics, overdueInvoices, unallocatedAdvances } = data;

  const [activeTab, setActiveTab] = useState<"invoices" | "advances" | "overdue">("invoices");

  // Modals
  const [isRaiseInvoiceOpen, setIsRaiseInvoiceOpen] = useState(false);
  const [isRecordReceiptOpen, setIsRecordReceiptOpen] = useState(false);
  const [isAllocateAdvanceOpen, setIsAllocateAdvanceOpen] = useState(false);
  const [selectedAdvanceId, setSelectedAdvanceId] = useState<string | null>(null);
  const [selectedAdvanceProjectId, setSelectedAdvanceProjectId] = useState<string | null>(null);

  // Form states
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filtered milestones for selected project
  const projectMilestones = milestones.filter(
    (m) => !selectedProjectId || m.project_id === selectedProjectId
  );

  // Filtered invoices for selected project
  const projectInvoices = invoices.filter(
    (inv) => !selectedProjectId || inv.project_id === selectedProjectId
  );

  // CSV Exporters
  function handleExportInvoicesCsv() {
    const headers = [
      "Invoice Number",
      "Project Code",
      "Project Name",
      "Milestone",
      "Invoice Date",
      "Due Date",
      "Amount Ex-GST (₹)",
      "GST (₹)",
      "Total Amount (₹)",
      "Settled Amount (₹)",
      "Outstanding (₹)",
      "Status",
      "Notes",
    ];

    const rows = exportRows.invoiceRows.map((r) => [
      r.invoice_number,
      r.project_code,
      r.project_name,
      r.milestone,
      r.invoice_date,
      r.due_date,
      r.amount_excl_gst,
      r.gst_amount,
      r.total_amount,
      r.settled_amount,
      r.outstanding_amount,
      r.status,
      r.note,
    ]);

    const csvText = generateCsvText(headers, rows);
    downloadCsvInBrowser(`westeel_invoices_${new Date().toISOString().slice(0, 10)}.csv`, csvText);
  }

  function handleExportReceiptsCsv() {
    const headers = [
      "Receipt Date",
      "Project Code",
      "Project Name",
      "Invoice Number",
      "Amount Received (₹)",
      "TDS Deducted (₹)",
      "Total Settlement (₹)",
      "Payment Mode",
      "Reference",
      "Notes",
    ];

    const rows = exportRows.receiptRows.map((r) => [
      r.receipt_date,
      r.project_code,
      r.project_name,
      r.invoice_number,
      r.amount_received,
      r.tds_amount,
      r.total_settlement,
      r.mode,
      r.reference,
      r.note,
    ]);

    const csvText = generateCsvText(headers, rows);
    downloadCsvInBrowser(`westeel_receipts_${new Date().toISOString().slice(0, 10)}.csv`, csvText);
  }

  // Handlers
  async function handleRaiseInvoice(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const res = await createInvoiceAction(formData);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsRaiseInvoiceOpen(false);
      setSelectedProjectId("");
      router.refresh();
    }
    setIsSubmitting(false);
  }

  async function handleRecordReceipt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const res = await createReceiptAction(formData);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsRecordReceiptOpen(false);
      setSelectedProjectId("");
      router.refresh();
    }
    setIsSubmitting(false);
  }

  async function handleAllocateAdvance(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedAdvanceId || !selectedAdvanceProjectId) return;

    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const invoiceId = formData.get("invoiceId") as string;

    if (!invoiceId) {
      setFormError("Please select an invoice to allocate this advance to");
      setIsSubmitting(false);
      return;
    }

    const res = await allocateReceiptAction(selectedAdvanceId, invoiceId, selectedAdvanceProjectId);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsAllocateAdvanceOpen(false);
      setSelectedAdvanceId(null);
      setSelectedAdvanceProjectId(null);
      router.refresh();
    }
    setIsSubmitting(false);
  }

  async function handleCancelInvoice(invoiceId: string, projectId: string, invoiceNumber: string) {
    if (!confirm(`Cancel invoice ${invoiceNumber}? This will exclude it from receivables.`)) {
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    const res = await cancelInvoiceAction(invoiceId, projectId);
    if (res.error) {
      setFormError(res.error);
    } else {
      router.refresh();
    }
    setIsSubmitting(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        summary={
          metrics.totalReceivablePaise === 0
            ? "Nothing to collect right now"
            : `${formatPaise(metrics.totalReceivablePaise)} to collect${metrics.totalOverduePaise > 0 ? ` · ${formatPaise(metrics.totalOverduePaise)} overdue` : ""}`
        }
        action={
          <>
            <button onClick={handleExportInvoicesCsv} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Invoices</span>
            </button>
            <button onClick={handleExportReceiptsCsv} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Receipts</span>
            </button>
            <button
              onClick={() => {
                setFormError(null);
                setIsRecordReceiptOpen(true);
              }}
              className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Record receipt</span>
            </button>
            <button
              onClick={() => {
                setFormError(null);
                setIsRaiseInvoiceOpen(true);
              }}
              className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Raise invoice</span>
            </button>
          </>
        }
      />

      {formError && (
        <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile label="To collect" value={formatPaise(metrics.totalReceivablePaise)} note="Unpaid invoices on all projects" />
        <StatTile
          label="Overdue"
          value={formatPaise(metrics.totalOverduePaise)}
          tone={metrics.totalOverduePaise > 0 ? "bad" : undefined}
          note={overdueInvoices.length ? `${overdueInvoices.length} ${overdueInvoices.length === 1 ? "invoice" : "invoices"} past due` : "None past due"}
        />
        <StatTile
          label="Advances to allocate"
          value={formatPaise(metrics.totalAdvancesPaise)}
          note={unallocatedAdvances.length ? `${unallocatedAdvances.length} ${unallocatedAdvances.length === 1 ? "payment" : "payments"} not linked to an invoice` : "Every payment is linked"}
        />
      </div>

      <StatusTabs
        label="View"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: "invoices", label: "All invoices", count: invoices.length },
          { key: "overdue", label: "Overdue", count: overdueInvoices.length },
          { key: "advances", label: "Advances to allocate", count: unallocatedAdvances.length },
        ]}
      />

      {activeTab === "invoices" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {invoices.length === 0 ? (
            <EmptyState
              icon={<Receipt />}
              title="No invoices yet"
              text="Raise an invoice against a project milestone to start tracking what customers owe."
              action={
                <button
                  onClick={() => {
                    setFormError(null);
                    setIsRaiseInvoiceOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Raise invoice</span>
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Invoice</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Received</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} className={`border-t border-[var(--line)] ${inv.is_cancelled ? "opacity-60" : ""}`}>
                      <td className={`py-4 px-5 font-medium text-slate-900 tabular-nums ${inv.is_cancelled ? "line-through" : ""}`}>{inv.invoice_number}</td>
                      <td className="py-4 px-4">
                        <div className="text-slate-700 truncate max-w-[220px]">{inv.project_name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{inv.project_code}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap tabular-nums">{shortDate(inv.due_date)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(inv.total_paise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(inv.settled_paise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-slate-900 tabular-nums">{formatPaise(inv.outstanding_paise)}</td>
                      <td className="py-4 px-4">
                        {inv.is_cancelled ? (
                          <StatusDot tone="neutral">Cancelled</StatusDot>
                        ) : inv.outstanding_paise === 0 ? (
                          <StatusDot tone="good">Paid</StatusDot>
                        ) : inv.is_overdue ? (
                          <StatusDot tone="bad">{inv.days_overdue} days overdue</StatusDot>
                        ) : (
                          <StatusDot tone="warn">Open</StatusDot>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setSelectedProjectId(inv.project_id);
                              setFormError(null);
                              setIsRecordReceiptOpen(true);
                            }}
                            className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer whitespace-nowrap"
                          >
                            Record payment
                          </button>
                          {!inv.is_cancelled && (
                            <button
                              onClick={() => handleCancelInvoice(inv.id, inv.project_id, inv.invoice_number)}
                              aria-label={`Cancel invoice ${inv.invoice_number}`}
                              title="Cancel invoice"
                              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-[var(--hover)] cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "advances" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {unallocatedAdvances.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title="No advances to allocate" text="Every payment received is linked to an invoice." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Received</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {unallocatedAdvances.map((adv) => (
                    <tr key={adv.receiptId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5 text-slate-600 whitespace-nowrap tabular-nums">{shortDate(adv.receiptDate)}</td>
                      <td className="py-4 px-4">
                        <div className="text-slate-700">{adv.projectName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{adv.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 capitalize">{adv.mode.replace("_", " ")}</td>
                      <td className="py-4 px-4 text-slate-600">{adv.reference || <span className="text-slate-400">—</span>}</td>
                      <td className="py-4 px-4 text-right font-medium text-slate-900 tabular-nums">{formatPaise(adv.amountReceivedPaise)}</td>
                      <td className="py-4 px-5 text-right">
                        <button
                          onClick={() => {
                            setSelectedAdvanceId(adv.receiptId);
                            setSelectedAdvanceProjectId(adv.projectId);
                            setFormError(null);
                            setIsAllocateAdvanceOpen(true);
                          }}
                          className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer whitespace-nowrap"
                        >
                          Allocate to invoice
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "overdue" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {overdueInvoices.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title="Nothing overdue" text="Every invoice is paid or still within its payment terms." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Invoice</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {overdueInvoices.map((inv) => (
                    <tr key={inv.invoiceId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5 font-medium text-slate-900 tabular-nums">{inv.invoiceNumber}</td>
                      <td className="py-4 px-4">
                        <div className="text-slate-700">{inv.projectName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{inv.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                        <div className="text-slate-600">{shortDate(inv.dueDate)}</div>
                        <div className="text-xs text-rose-600 mt-0.5">{inv.daysOverdue} days overdue</div>
                      </td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(inv.totalPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-rose-600 tabular-nums">{formatPaise(inv.outstandingPaise)}</td>
                      <td className="py-4 px-5 text-right">
                        <button
                          onClick={() => {
                            setSelectedProjectId(inv.projectId);
                            setFormError(null);
                            setIsRecordReceiptOpen(true);
                          }}
                          className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer whitespace-nowrap"
                        >
                          Record payment
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: RAISE INVOICE */}
      {isRaiseInvoiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>Raise Customer Invoice</span>
              </h2>
              <button
                onClick={() => setIsRaiseInvoiceOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRaiseInvoice} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Project <span className="text-rose-400">*</span>
                </label>
                <select
                  name="projectId"
                  required
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">Select Project</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Invoice # <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="invoiceNumber"
                    required
                    placeholder="e.g. WB-INV-2026-001"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Payment Milestone (Optional)
                  </label>
                  <select
                    name="paymentMilestoneId"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">None (Custom Invoice)</option>
                    {projectMilestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} (₹{m.amount_excl_gst})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Invoice Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    name="invoiceDate"
                    required
                    defaultValue={defaultDates.today}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Due Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    name="dueDate"
                    required
                    defaultValue={defaultDates.due}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Amount Ex-GST (₹) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="amountExclGst"
                    required
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">GST Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="gstAmount"
                    defaultValue="0"
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">Notes</label>
                <textarea
                  name="note"
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRaiseInvoiceOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Raise Invoice</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD RECEIPT */}
      {isRecordReceiptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-400" />
                <span>Record Customer Receipt</span>
              </h2>
              <button
                onClick={() => setIsRecordReceiptOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordReceipt} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Project <span className="text-rose-400">*</span>
                </label>
                <select
                  name="projectId"
                  required
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">Select Project</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">Invoice (Optional)</label>
                <select
                  name="invoiceId"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">Advance Received (Unallocated)</option>
                  {projectInvoices
                    .filter((inv) => !inv.is_cancelled)
                    .map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoice_number} (Outstanding: {formatPaise(inv.outstanding_paise)})
                      </option>
                    ))}
                </select>
                <span className="text-[10px] text-slate-500">
                  Leave unselected to record as advance received.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Receipt Date</label>
                  <input
                    type="date"
                    name="receiptDate"
                    required
                    defaultValue={defaultDates.today}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Amount Received (₹) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="amountReceived"
                    required
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">TDS Deducted (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="tdsAmount"
                    defaultValue="0"
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Payment Mode</label>
                  <select
                    name="mode"
                    defaultValue="bank_transfer"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300 mb-1">Reference / UTR #</label>
                  <input
                    type="text"
                    name="reference"
                    placeholder="Bank reference or cheque #"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">Notes</label>
                <textarea
                  name="note"
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRecordReceiptOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Record Receipt</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ALLOCATE ADVANCE */}
      {isAllocateAdvanceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-400" />
                <span>Allocate Customer Advance</span>
              </h2>
              <button
                onClick={() => setIsAllocateAdvanceOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAllocateAdvance} className="p-6 space-y-4 text-xs">
              <p className="text-slate-400">
                Select an open invoice from this project to allocate this customer advance to.
              </p>

              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Target Invoice <span className="text-rose-400">*</span>
                </label>
                <select
                  name="invoiceId"
                  required
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">Select Invoice</option>
                  {invoices
                    .filter((inv) => inv.project_id === selectedAdvanceProjectId && !inv.is_cancelled)
                    .map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoice_number} (Outstanding: {formatPaise(inv.outstanding_paise)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAllocateAdvanceOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Allocate Advance</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
