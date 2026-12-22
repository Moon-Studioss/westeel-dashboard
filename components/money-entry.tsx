"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { createBillAction } from "@/lib/costs/actions";
import { createExpenseAction } from "@/lib/accounts/actions";
import { getTodayISTString } from "@/lib/rules/costs";

type Project = { id: string; code: string; name: string };
type Category = { id: string; name: string };
type Order = { id: string; project_id: string; vendor_name: string; description: string };

const field = "w-full h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm";
const label = "block text-xs text-slate-500 mb-1";
const OFFICE = ["Payroll", "Rent", "EMI", "Statutory", "Operating Expenses", "Other"] as const;
const OFFICE_LABEL: Record<(typeof OFFICE)[number], string> = {
  Payroll: "Salaries",
  Rent: "Office / factory rent",
  EMI: "Loan EMI",
  Statutory: "GST / TDS / taxes paid",
  "Operating Expenses": "Office running (power, phone, travel)",
  Other: "Other",
};
const MODES = [
  ["bank_transfer", "Bank transfer"],
  ["upi", "UPI"],
  ["cash", "Cash"],
  ["cheque", "Cheque"],
  ["other", "Other"],
] as const;

function addDays(d: string, n: number) {
  return new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-[var(--hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** "Add bill" (a vendor or subcontractor bill to pay later) and "Add expense" (already paid: site or office). */
export function MoneyEntry({ projects, categories, orders }: { projects: Project[]; categories: Category[]; orders: Order[] }) {
  const router = useRouter();
  const today = getTodayISTString();
  const [open, setOpen] = useState<"bill" | "expense" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [billDate, setBillDate] = useState(today);
  const [expenseFor, setExpenseFor] = useState<"project" | "office">("project");
  const siteCategory = categories.find((c) => c.name === "Site expenses")?.id ?? categories[0]?.id ?? "";

  const show = (which: "bill" | "expense") => {
    setError(null);
    setBillDate(today);
    setOpen(which);
  };
  const done = (res: { error?: string }) => {
    setBusy(false);
    if (res.error) return setError(res.error);
    setOpen(null);
    router.refresh();
  };

  async function submitBill(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    done(
      await createBillAction({
        projectId,
        categoryId: String(f.get("category")),
        vendorOrderId: String(f.get("order") || "") || null,
        billType: f.get("type") as "supplier_bill" | "subcontractor_bill",
        vendorName: String(f.get("vendor")).trim(),
        billNumber: String(f.get("number")).trim(),
        billDate,
        dueDate: String(f.get("due")),
        amountExclGst: Number(f.get("amount")),
        gstAmount: Number(f.get("gst") || 0),
        note: String(f.get("note") || "").trim() || null,
      })
    );
  }

  async function submitExpense(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    done(
      await createExpenseAction({
        kind: expenseFor,
        date: String(f.get("date")),
        amount: String(f.get("amount")),
        gst: String(f.get("gst") || 0),
        paidTo: String(f.get("paidTo")),
        description: String(f.get("description")),
        voucher: String(f.get("voucher") || "") || undefined,
        mode: f.get("mode") as (typeof MODES)[number][0],
        projectId: expenseFor === "project" ? projectId : undefined,
        categoryId: expenseFor === "project" ? String(f.get("category")) : undefined,
        officeCategory: expenseFor === "office" ? (f.get("officeCategory") as (typeof OFFICE)[number]) : undefined,
      })
    );
  }

  const projectSelect = (
    <div>
      <label htmlFor="me-project" className={label}>Project</label>
      <select id="me-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} required className={field}>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
        ))}
      </select>
    </div>
  );
  const errorBox = error && <p role="alert" className="text-sm text-rose-600">{error}</p>;
  const submit = (text: string) => (
    <div className="flex justify-end gap-2 pt-1">
      <button type="button" onClick={() => setOpen(null)} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer">Cancel</button>
      <button type="submit" disabled={busy} className="h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Saving…" : text}</button>
    </div>
  );

  return (
    <>
      <button type="button" onClick={() => show("expense")} className="h-10 px-4 btn-spatial-glass text-sm cursor-pointer inline-flex items-center gap-2">
        <Plus className="w-4 h-4" /> Add expense
      </button>
      <button type="button" onClick={() => show("bill")} disabled={projects.length === 0} title={projects.length === 0 ? "Add a project first" : undefined} className="h-10 px-4 btn-spatial-blue text-sm cursor-pointer inline-flex items-center gap-2 disabled:opacity-50">
        <Plus className="w-4 h-4" /> Add bill
      </button>

      {open === "bill" && (
        <Modal title="Add a vendor bill" onClose={() => setOpen(null)}>
          <form onSubmit={submitBill} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">{projectSelect}</div>
            <div>
              <label htmlFor="b-type" className={label}>Type</label>
              <select id="b-type" name="type" className={field}>
                <option value="supplier_bill">Supplier (material)</option>
                <option value="subcontractor_bill">Subcontractor (labour / work)</option>
              </select>
            </div>
            <div>
              <label htmlFor="b-cat" className={label}>Category</label>
              <select id="b-cat" name="category" required className={field}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="b-vendor" className={label}>Vendor</label>
              <input id="b-vendor" name="vendor" required maxLength={200} className={field} />
            </div>
            <div>
              <label htmlFor="b-number" className={label}>Bill number</label>
              <input id="b-number" name="number" required maxLength={100} className={field} />
            </div>
            <div>
              <label htmlFor="b-date" className={label}>Bill date</label>
              <input id="b-date" type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} required className={field} />
            </div>
            <div>
              <label htmlFor="b-due" className={label}>Due date</label>
              <input id="b-due" key={billDate} name="due" type="date" defaultValue={addDays(billDate, 30)} required className={field} />
            </div>
            <div>
              <label htmlFor="b-amount" className={label}>Amount without GST (₹)</label>
              <input id="b-amount" name="amount" type="number" min="0" step="0.01" inputMode="decimal" required className={field} />
            </div>
            <div>
              <label htmlFor="b-gst" className={label}>GST (₹)</label>
              <input id="b-gst" name="gst" type="number" min="0" step="0.01" inputMode="decimal" defaultValue="0" className={field} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="b-order" className={label}>Against purchase order (optional)</label>
              <select id="b-order" name="order" className={field}>
                <option value="">No PO</option>
                {orders.filter((o) => o.project_id === projectId).map((o) => (
                  <option key={o.id} value={o.id}>{o.vendor_name} · {o.description}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="b-note" className={label}>Note (optional)</label>
              <input id="b-note" name="note" maxLength={500} className={field} />
            </div>
            <div className="sm:col-span-2 space-y-3">
              {errorBox}
              {submit("Save bill")}
            </div>
          </form>
        </Modal>
      )}

      {open === "expense" && (
        <Modal title="Add an expense already paid" onClose={() => setOpen(null)}>
          <form onSubmit={submitExpense} className="grid gap-3 sm:grid-cols-2">
            <fieldset className="sm:col-span-2 flex gap-2">
              <legend className="sr-only">Expense for</legend>
              {(["project", "office"] as const).map((k) => (
                <label key={k} className={`flex-1 h-10 rounded-lg border text-sm flex items-center justify-center cursor-pointer ${expenseFor === k ? "border-[var(--ink)] text-slate-900 font-medium" : "border-[var(--line)] text-slate-500"}`}>
                  <input type="radio" name="for" value={k} checked={expenseFor === k} onChange={() => setExpenseFor(k)} className="sr-only" />
                  {k === "project" ? "Site / project" : "Office / overhead"}
                </label>
              ))}
            </fieldset>
            {expenseFor === "project" ? (
              <>
                {projects.length === 0 ? (
                  <p className="sm:col-span-2 text-sm text-slate-500">No active projects. Add office expenses here, or add a project first.</p>
                ) : (
                  <>
                    {projectSelect}
                    <div>
                      <label htmlFor="e-cat" className={label}>Category</label>
                      <select id="e-cat" name="category" defaultValue={siteCategory} required className={field}>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="sm:col-span-2">
                <label htmlFor="e-office" className={label}>Type</label>
                <select id="e-office" name="officeCategory" className={field}>
                  {OFFICE.map((c) => <option key={c} value={c}>{OFFICE_LABEL[c]}</option>)}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="e-paidto" className={label}>Paid to</label>
              <input id="e-paidto" name="paidTo" required maxLength={200} className={field} />
            </div>
            <div>
              <label htmlFor="e-date" className={label}>Date paid</label>
              <input id="e-date" name="date" type="date" defaultValue={today} required className={field} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="e-desc" className={label}>What for</label>
              <input id="e-desc" name="description" required maxLength={500} placeholder="e.g. Welding rods, crew lunch, diesel" className={field} />
            </div>
            <div>
              <label htmlFor="e-amount" className={label}>{expenseFor === "project" ? "Amount without GST (₹)" : "Amount (₹)"}</label>
              <input id="e-amount" name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required className={field} />
            </div>
            {expenseFor === "project" && (
              <div>
                <label htmlFor="e-gst" className={label}>GST (₹)</label>
                <input id="e-gst" name="gst" type="number" min="0" step="0.01" inputMode="decimal" defaultValue="0" className={field} />
              </div>
            )}
            <div>
              <label htmlFor="e-mode" className={label}>Paid by</label>
              <select id="e-mode" name="mode" defaultValue="cash" className={field}>
                {MODES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="e-voucher" className={label}>Voucher / bill no. (optional)</label>
              <input id="e-voucher" name="voucher" maxLength={100} className={field} />
            </div>
            <div className="sm:col-span-2 space-y-3">
              {errorBox}
              {submit("Save expense")}
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
