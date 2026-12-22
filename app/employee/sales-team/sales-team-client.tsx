"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addSalesTeamMemberAction, setEnquiryHandlerAction, setSalesTeamMemberActiveAction } from "@/lib/sales/actions";
import type { SalesTeamMember } from "@/lib/sales/types";
import { StatusDot } from "@/components/page-kit";

const field = "h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-base sm:text-sm";
const ROLE = { field: "Field sales", tele: "Tele-calling" } as const;

type Lead = { id: string; title: string; customer: string | null; handled_by: string | null; status: string };

/** Field sales and tele-calling staff (they do not log in), and which open lead each one handles. */
export function SalesTeamClient({ members, leads }: { members: SalesTeamMember[]; leads: Lead[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = members.filter((m) => m.is_active);

  async function run(key: string, fn: () => Promise<{ error?: string }>) {
    setBusy(key);
    setError(null);
    const res = await fn();
    setBusy(null);
    if (res.error) setError(res.error);
    else router.refresh();
    return !res.error;
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (await run("add", () => addSalesTeamMemberAction({ name: String(f.get("name") ?? ""), role: String(f.get("role") ?? "") }))) form.reset();
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="people">
        <h2 id="people" className="p-5 pb-3 text-lg font-semibold text-slate-900">People</h2>
        <form onSubmit={add} className="px-5 pb-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label htmlFor="member-name" className="block text-xs text-slate-500 mb-1">Name</label>
            <input id="member-name" name="name" required maxLength={100} className={`${field} w-full`} />
          </div>
          <div>
            <label htmlFor="member-role" className="block text-xs text-slate-500 mb-1">Works on</label>
            <select id="member-role" name="role" required defaultValue="field" className={field}>
              <option value="field">{ROLE.field}</option>
              <option value="tele">{ROLE.tele}</option>
            </select>
          </div>
          <button type="submit" disabled={busy === "add"} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">Add person</button>
        </form>
        {members.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">Add the people who make calls and visits for you.</p>
        ) : (
          <ul>
            {members.map((m) => (
              <li key={m.id} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="text-slate-900 truncate">{m.name}</div>
                  <div className="text-xs text-slate-500">{ROLE[m.role]}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs"><StatusDot tone={m.is_active ? "good" : "neutral"}>{m.is_active ? "Active" : "Left"}</StatusDot></span>
                  <button
                    type="button"
                    disabled={busy === m.id}
                    onClick={() => run(m.id, () => setSalesTeamMemberActiveAction(m.id, !m.is_active))}
                    className="h-8 px-3 text-xs btn-spatial-glass cursor-pointer disabled:opacity-50"
                  >
                    {m.is_active ? "Mark as left" : "Bring back"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="hand-out">
        <h2 id="hand-out" className="p-5 pb-3 text-lg font-semibold text-slate-900">Hand out leads</h2>
        {leads.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">No open leads.</p>
        ) : (
          <ul>
            {leads.map((l) => {
              const gone = l.handled_by && !active.some((m) => m.id === l.handled_by);
              return (
                <li key={l.id} className="px-5 py-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-900 truncate">{l.title}</div>
                    <div className="text-xs text-slate-500">{[l.customer, l.status === "quoted" ? "Quoted" : "Open"].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="shrink-0">
                    <label htmlFor={`handler-${l.id}`} className="sr-only">Handled by</label>
                    <select
                      id={`handler-${l.id}`}
                      value={gone ? "" : (l.handled_by ?? "")}
                      disabled={busy === l.id}
                      onChange={(e) => run(l.id, () => setEnquiryHandlerAction(l.id, e.target.value))}
                      className={field}
                    >
                      <option value="">Me</option>
                      {active.map((m) => <option key={m.id} value={m.id}>{m.name} ({ROLE[m.role].toLowerCase()})</option>)}
                    </select>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
