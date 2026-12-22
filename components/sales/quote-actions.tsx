"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  closeQuoteAction,
  decideQuoteApprovalAction,
  requestQuoteApprovalAction,
  saveMinMarginAction,
  updateQuotationStatusAction,
} from "@/lib/sales/actions";
import { WIN_REASONS, needsOwnerApproval, perTon } from "@/lib/rules/sales";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import type { LostReasonItem, SalesTeamMember } from "@/lib/sales/types";

const small = "h-8 px-3 text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap";
const field = "h-9 px-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-base sm:text-sm";

type Q = { id: string; status: string; approval_status?: string | null };

/**
 * What can be done with a quote now: send a draft, ask the owner (below the minimum margin), approve or reject (owner),
 * or close a sent quote as won or lost with the reason.
 */
export function QuoteActions({ q, owner, needsApproval, lostReasons }: { q: Q; owner?: boolean; needsApproval?: boolean; lostReasons: LostReasonItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState<"won" | "lost" | null>(null);

  async function run(fn: () => Promise<{ error?: string }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (res.error) setError(res.error);
    else {
      setClosing(null);
      router.refresh();
    }
  }

  function send() {
    const fd = new FormData();
    fd.append("quotation_id", q.id);
    fd.append("status", "sent");
    return run(() => updateQuotationStatusAction(null, fd));
  }

  function close(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() =>
      closeQuoteAction({
        quotationId: q.id,
        outcome: closing!,
        winReason: String(f.get("reason") ?? ""),
        lostReasonId: String(f.get("reason") ?? ""),
        note: String(f.get("note") ?? ""),
      }),
    );
  }

  let body: React.ReactNode = null;
  if (q.status === "draft") {
    if (owner && q.approval_status === "requested") {
      body = (
        <>
          <button type="button" disabled={busy} onClick={() => run(() => decideQuoteApprovalAction(q.id, false))} className={`${small} btn-spatial-glass`}>Reject</button>
          <button type="button" disabled={busy} onClick={() => run(() => decideQuoteApprovalAction(q.id, true))} className={`${small} btn-spatial-blue`}>Approve</button>
        </>
      );
    } else if (!owner && needsApproval && q.approval_status === "requested") {
      body = <span className="text-xs text-slate-500">With the owner</span>;
    } else if (!owner && needsApproval) {
      body = <button type="button" disabled={busy} onClick={() => run(() => requestQuoteApprovalAction(q.id))} className={`${small} btn-spatial-blue`}>Ask owner</button>;
    } else {
      body = <button type="button" disabled={busy} onClick={send} className={`${small} btn-spatial-blue`}>Send</button>;
    }
  } else if ((q.status === "sent" || q.status === "negotiating") && !closing) {
    body = (
      <>
        <button type="button" onClick={() => setClosing("lost")} className={`${small} btn-spatial-glass`}>Lost</button>
        <button type="button" onClick={() => setClosing("won")} className={`${small} btn-spatial-blue`}>Won</button>
      </>
    );
  }

  if (closing) {
    return (
      <form onSubmit={close} className="flex flex-wrap items-center justify-end gap-2">
        <label className="sr-only" htmlFor={`reason-${q.id}`}>{closing === "won" ? "Why it was won" : "Why it was lost"}</label>
        <select id={`reason-${q.id}`} name="reason" required defaultValue="" className={field}>
          <option value="" disabled>{closing === "won" ? "Why won?" : "Why lost?"}</option>
          {closing === "won"
            ? Object.entries(WIN_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)
            : lostReasons.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        {closing === "lost" && (
          <>
            <label className="sr-only" htmlFor={`note-${q.id}`}>Note</label>
            <input id={`note-${q.id}`} name="note" maxLength={1000} placeholder="Note (optional)" className={`${field} w-36`} />
          </>
        )}
        <button type="button" onClick={() => setClosing(null)} className={`${small} btn-spatial-glass`}>Cancel</button>
        <button type="submit" disabled={busy} className={`${small} btn-spatial-blue`}>{closing === "won" ? "Mark won" : "Mark lost"}</button>
        {error && <p role="alert" className="w-full text-right text-xs text-rose-600">{error}</p>}
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {q.status === "draft" && q.approval_status === "rejected" && <span className="text-xs text-rose-600">Owner said no</span>}
      {body}
      {error && <p role="alert" className="w-full text-right text-xs text-rose-600">{error}</p>}
    </div>
  );
}

/** The owner's minimum margin per ton; quotes below it wait for the owner's approval. */
export function MinMarginForm({ value }: { value: number | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await saveMinMarginAction(String(new FormData(e.currentTarget).get("margin") ?? ""));
    setBusy(false);
    setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: "Saved" });
    if (!res.error) router.refresh();
  }

  return (
    <form onSubmit={save} className="glass-panel rounded-2xl p-5 space-y-3" aria-labelledby="min-margin">
      <h2 id="min-margin" className="text-lg font-semibold text-slate-900">Your minimum margin</h2>
      <div>
        <label htmlFor="margin" className="block text-xs text-slate-500 mb-1">Quotes below this margin per MT need your approval before they go out (₹)</label>
        <input id="margin" name="margin" type="number" min="1" step="1" inputMode="numeric" defaultValue={value ?? ""} placeholder="No minimum" className="w-full sm:max-w-xs h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-base sm:text-sm" />
      </div>
      <div className="flex items-center justify-end gap-3">
        {message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>}
        <button type="submit" disabled={busy} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Saving…" : "Save minimum"}</button>
      </div>
    </form>
  );
}

const rupees = (r: number) => formatPaise(rupeesToPaise(r), { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const legacyInput = "w-full p-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono text-base sm:text-xs";

/** Amount, steel weight and estimated cost of a quote, with rate and margin per MT worked out as they are typed. */
export function QuoteCostFields({ amount, minMargin }: { amount?: number; minMargin: number | null }) {
  const [v, setV] = useState({ amount: amount ? String(amount) : "", tons: "", cost: "" });
  const q = { amount_excl_gst: Number(v.amount), steel_tons: Number(v.tons) || null, estimated_cost: v.cost === "" ? null : Number(v.cost) };
  const pt = perTon(q);
  const below = pt?.margin != null && needsOwnerApproval(q, minMargin);
  const input = (key: keyof typeof v, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`quote-${key}`} className="block text-slate-700 font-semibold mb-1">{label}</label>
      <input id={`quote-${key}`} type="number" required inputMode="decimal" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} className={legacyInput} {...props} />
    </div>
  );
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        {input("amount", "Amount before GST (₹) *", { name: "amount_excl_gst", min: 1, step: 1 })}
        {input("tons", "Steel weight (MT) *", { name: "steel_tons", min: 0.01, step: 0.01 })}
        {input("cost", "Estimated cost (₹) *", { name: "estimated_cost", min: 0, step: 1 })}
      </div>
      {pt && (
        <p className={`text-xs ${below ? "text-rose-600" : "text-slate-500"}`}>
          {rupees(pt.rate)} per MT{pt.margin !== null && ` · margin ${rupees(pt.margin)} per MT`}
          {below && ` · below the owner's minimum of ${rupees(minMargin!)}, so it goes to the owner for approval first`}
        </p>
      )}
    </div>
  );
}

/** Which team member made a call or visit; blank means the person logging it. */
export function DoneBySelect({ team, className, ...rest }: { team: SalesTeamMember[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const active = team.filter((t) => t.is_active);
  if (!active.length) return null;
  return (
    <div>
      <label htmlFor="done-by" className="block text-slate-500 font-medium mb-1">Who made it</label>
      <select id="done-by" name="done_by" className={className} {...rest}>
        <option value="">Me</option>
        {active.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.role === "field" ? "field sales" : "tele-calling"})</option>)}
      </select>
    </div>
  );
}
