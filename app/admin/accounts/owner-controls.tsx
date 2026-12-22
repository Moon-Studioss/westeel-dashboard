"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decidePaymentApprovalAction, saveAccountLimitsAction } from "@/lib/accounts/actions";
import type { PaymentApproval } from "@/lib/accounts/queries";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import { shortDate } from "@/components/page-kit";

const field = "w-full h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm";

/** Payments above the limit that the Accountant asked the owner to approve. */
export function PaymentApprovals({ items }: { items: PaymentApproval[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    setError(null);
    const res = await decidePaymentApprovalAction(id, approve);
    setBusy(null);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="approvals">
      <h2 id="approvals" className="p-5 pb-3 text-lg font-semibold text-slate-900">Payments waiting for you</h2>
      {error && <p role="alert" className="px-5 pb-2 text-sm text-rose-600">{error}</p>}
      <ul>
        {items.map((a) => (
          <li key={a.id} className="px-5 py-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <div className="text-slate-900">
                {formatPaise(rupeesToPaise(a.amount), { minimumFractionDigits: 0, maximumFractionDigits: 0 })} to {a.bill?.vendor_name ?? "vendor"}
              </div>
              <div className="text-xs text-slate-500">
                {[a.bill?.bill_number, a.bill?.project?.code, a.requester?.full_name && `asked by ${a.requester.full_name}`, shortDate(a.created_at)].filter(Boolean).join(" · ")}
              </div>
              {a.note && <div className="text-xs text-slate-600 mt-0.5">{a.note}</div>}
            </div>
            <div className="flex gap-2 shrink-0">
              <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, false)} className="h-9 px-4 btn-spatial-glass text-sm cursor-pointer disabled:opacity-50">Reject</button>
              <button type="button" disabled={busy === a.id} onClick={() => decide(a.id, true)} className="h-9 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">Approve</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The owner's two money rules: payment approval limit and monthly fixed-cost target. */
export function AccountLimits({ paymentLimit, fixedCostTarget }: { paymentLimit: number | null; fixedCostTarget: number | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMessage(null);
    const res = await saveAccountLimitsAction({ paymentLimit: String(f.get("limit") ?? ""), fixedCostTarget: String(f.get("target") ?? "") });
    setBusy(false);
    setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: "Saved" });
    if (!res.error) router.refresh();
  }

  return (
    <form onSubmit={save} className="glass-panel rounded-2xl p-5 space-y-3" aria-labelledby="limits">
      <h2 id="limits" className="text-lg font-semibold text-slate-900">Your limits</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="limit" className="block text-xs text-slate-500 mb-1">Payments above this need your approval (₹)</label>
          <input id="limit" name="limit" type="number" min="1" step="1" inputMode="numeric" defaultValue={paymentLimit ?? ""} placeholder="No limit" className={field} />
        </div>
        <div>
          <label htmlFor="target" className="block text-xs text-slate-500 mb-1">Monthly fixed-cost target (₹)</label>
          <input id="target" name="target" type="number" min="1" step="1" inputMode="numeric" defaultValue={fixedCostTarget ?? ""} placeholder="No target" className={field} />
        </div>
      </div>
      <div className="flex items-center justify-end gap-3">
        {message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>}
        <button type="submit" disabled={busy} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Saving…" : "Save limits"}</button>
      </div>
    </form>
  );
}
