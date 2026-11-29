"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CollectionsOverviewData, PaymentMode, BillingExportData } from "@/lib/billing/types";
import { createReceiptAction, allocateReceiptAction } from "@/lib/billing/actions";
import { formatPaise } from "@/lib/money";
import { generateCsvText, downloadCsvInBrowser } from "@/lib/billing/csv";
import { IndianRupee, Download, Plus, Search, CheckCircle2, Loader2, X, CreditCard, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatTile, StatusTabs, shortDate } from "@/components/page-kit";

interface CollectionsClientProps {
  data: CollectionsOverviewData;
  activeProjects: Array<{ id: string; code: string; name: string }>;
  openInvoices: Array<{
    id: string;
    invoice_number: string;
    project_id: string;
    project_code: string;
    outstanding_paise: number;
  }>;
  exportRows: BillingExportData;
}

export function CollectionsClient({
  data,
  activeProjects,
  openInvoices,
  exportRows,
}: CollectionsClientProps) {
  const router = useRouter();
  const { metrics, projects, overdueInvoices, unallocatedAdvances } = data;

  const [activeTab, setActiveTab] = useState<"overdue" | "projects" | "advances">("overdue");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isRecordReceiptOpen, setIsRecordReceiptOpen] = useState(false);
  const [isAllocateAdvanceOpen, setIsAllocateAdvanceOpen] = useState(false);
  const [selectedAdvanceId, setSelectedAdvanceId] = useState<string | null>(null);
  const [selectedAdvanceProjectId, setSelectedAdvanceProjectId] = useState<string | null>(null);

  // Form states
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filtered lists
  const filteredOverdue = overdueInvoices.filter(
    (inv) =>
      inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.projectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.projectName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProjects = projects.filter(
    (p) =>
      p.projectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.projectName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAdvances = unallocatedAdvances.filter(
    (adv) =>
      adv.projectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      adv.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (adv.reference && adv.reference.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Filter invoices for selected project in the receipt modal
  const projectInvoicesForReceipt = openInvoices.filter(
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections"
        summary={
          metrics.totalReceivablePaise === 0
            ? "Nothing to collect right now"
            : `${formatPaise(metrics.totalReceivablePaise)} to collect${
                metrics.totalOverduePaise > 0 ? ` · ${formatPaise(metrics.totalOverduePaise)} overdue across ${overdueInvoices.length} ${overdueInvoices.length === 1 ? "invoice" : "invoices"}` : ""
              }`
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
              className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record receipt</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="To collect" value={formatPaise(metrics.totalReceivablePaise)} note="Unpaid invoices" />
        <StatTile
          label="Overdue"
          value={formatPaise(metrics.totalOverduePaise)}
          tone={metrics.totalOverduePaise > 0 ? "bad" : undefined}
          note={overdueInvoices.length ? `${overdueInvoices.length} ${overdueInvoices.length === 1 ? "invoice" : "invoices"} past due` : "None past due"}
        />
        <StatTile label="Not yet due" value={formatPaise(metrics.currentPaise)} note="Within payment terms" />
        <StatTile label="Advances to allocate" value={formatPaise(metrics.totalAdvancesPaise)} note="Received, not linked to an invoice" />
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <div className="text-sm font-medium text-slate-900 mb-3">By age</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            ["Not yet due", metrics.currentPaise, false],
            ["1–30 days overdue", metrics.bucket1_30Paise, true],
            ["31–60 days", metrics.bucket31_60Paise, true],
            ["61–90 days", metrics.bucket61_90Paise, true],
            ["Over 90 days", metrics.bucketOver90Paise, true],
          ].map(([label, paise, overdue]) => (
            <div key={label as string}>
              <div className="text-xs text-slate-500">{label as string}</div>
              <div className={`text-base font-medium mt-1 tabular-nums ${overdue && (paise as number) > 0 ? "text-rose-600" : "text-slate-900"}`}>
                {formatPaise(paise as number)}
              </div>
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
            { key: "overdue", label: "Overdue invoices", count: overdueInvoices.length },
            { key: "projects", label: "By project", count: projects.length },
            { key: "advances", label: "Advances to allocate", count: unallocatedAdvances.length },
          ]}
        />
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <label htmlFor="collections-search" className="sr-only">Search</label>
          <input
            id="collections-search"
            type="search"
            placeholder="Search invoice or project"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
          />
        </div>
      </div>

      {activeTab === "overdue" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredOverdue.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title={searchQuery ? "No overdue invoices match" : "Nothing overdue"} text={searchQuery ? undefined : "Every invoice is paid or still within its payment terms."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Invoice</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Received</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOverdue.map((inv) => (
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
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(inv.settledPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-rose-600 tabular-nums">{formatPaise(inv.outstandingPaise)}</td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1">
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
                          <Link href={`/x9admin/projects/${inv.projectId}?tab=billing`} aria-label={`Open ${inv.projectName} billing`} title="Project billing" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-[var(--hover)]">
                            <ChevronRight className="w-4 h-4" />
                          </Link>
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

      {activeTab === "projects" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredProjects.length === 0 ? (
            <EmptyState title={searchQuery ? "No projects match" : "No invoices raised yet"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-3 px-5">Project</th>
                    <th className="py-3 px-4">Invoices</th>
                    <th className="py-3 px-4 text-right">Invoiced</th>
                    <th className="py-3 px-4 text-right">Received</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4 text-right">Overdue</th>
                    <th className="py-3 px-4 text-right">Advances</th>
                    <th className="w-10" aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((p) => (
                    <tr key={p.projectId} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <Link href={`/x9admin/projects/${p.projectId}?tab=billing`} className="font-medium text-slate-900 hover:underline">
                          {p.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{p.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {p.invoicesCount}
                        {p.overdueInvoicesCount > 0 && <span className="text-rose-600"> · {p.overdueInvoicesCount} overdue</span>}
                      </td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(p.totalInvoicedPaise)}</td>
                      <td className="py-4 px-4 text-right text-slate-600 tabular-nums">{formatPaise(p.totalSettledPaise)}</td>
                      <td className="py-4 px-4 text-right font-medium text-slate-900 tabular-nums">{formatPaise(p.totalOutstandingPaise)}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-rose-600">{p.totalOverduePaise > 0 ? formatPaise(p.totalOverduePaise) : <span className="text-slate-400">—</span>}</td>
                      <td className="py-4 px-4 text-right tabular-nums text-slate-600">{p.unallocatedAdvancesPaise > 0 ? formatPaise(p.unallocatedAdvancesPaise) : <span className="text-slate-400">—</span>}</td>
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

      {activeTab === "advances" && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {filteredAdvances.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title={searchQuery ? "No advances match" : "No advances to allocate"} text={searchQuery ? undefined : "Every payment received is linked to an invoice."} />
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
                  {filteredAdvances.map((adv) => (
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
                className="text-slate-400 hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordReceipt} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs">
                  {formError}
                </div>
              )}

              {/* Project Select */}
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

              {/* Optional Invoice Link (Leave empty for unallocated advance per Rule F3) */}
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Invoice (Optional)
                </label>
                <select
                  name="invoiceId"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="">Advance Received (Unallocated)</option>
                  {projectInvoicesForReceipt.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} (Outstanding: {formatPaise(inv.outstanding_paise)})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Leave unselected to record as an advance received. You can allocate it to an invoice later.
                </p>
              </div>

              {/* Dates & Amounts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Receipt Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    name="receiptDate"
                    required
                    defaultValue={new Date().toISOString().slice(0, 10)}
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
                  <label className="block font-medium text-slate-300 mb-1">
                    TDS Deducted (₹)
                  </label>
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

              {/* Mode & Reference */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    Payment Mode
                  </label>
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
                  <label className="block font-medium text-slate-300 mb-1">
                    Reference / UTR #
                  </label>
                  <input
                    type="text"
                    name="reference"
                    placeholder="Bank reference or cheque #"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Note
                </label>
                <textarea
                  name="note"
                  rows={2}
                  placeholder="Optional internal remarks..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRecordReceiptOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium transition"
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

      {/* MODAL: ALLOCATE ADVANCE TO INVOICE */}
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
                className="text-slate-400 hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAllocateAdvance} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs">
                  {formError}
                </div>
              )}

              <p className="text-slate-400">
                Select an open invoice from this project to link this customer advance payment to.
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
                  {openInvoices
                    .filter((inv) => inv.project_id === selectedAdvanceProjectId)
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
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium transition"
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
