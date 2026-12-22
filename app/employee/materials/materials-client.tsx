"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader, StatusDot, shortDate } from "@/components/page-kit";
import { addMaterialEntryAction } from "@/lib/production/actions";
import type { MaterialEntry, ProductionRow } from "@/lib/production/queries";
import { WASTAGE_LIMIT_PCT } from "@/lib/rules/projects";

type Project = Pick<ProductionRow, "id" | "code" | "name" | "material">;
const field = "w-full h-10 px-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-900 text-sm";
const kg = (v: number) => v.toLocaleString("en-IN");
const WEIGHTS = [
  ["received", "Received (kg)"],
  ["issued", "Issued to work (kg)"],
  ["used", "Used, net fabricated (kg)"],
  ["scrap", "Scrap returned (kg)"],
] as const;

export function MaterialsClient({ today, projects, entries }: { today: string; projects: Project[]; entries: MaterialEntry[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const name = (id: string) => projects.find((p) => p.id === id)?.code ?? "Closed project";
  const high = projects.filter((p) => (p.material?.pct ?? 0) > WASTAGE_LIMIT_PCT).length;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]));
    setBusy(true);
    setMessage(null);
    const res = await addMaterialEntryAction(f);
    setBusy(false);
    setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: "Added" });
    if (!res.error) {
      for (const [k] of WEIGHTS) (form.elements.namedItem(k) as HTMLInputElement).value = "";
      (form.elements.namedItem("note") as HTMLInputElement).value = "";
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Material register" summary={high ? `${high} ${high === 1 ? "project" : "projects"} above ${WASTAGE_LIMIT_PCT}% wastage` : `Wastage limit ${WASTAGE_LIMIT_PCT}% of steel issued`} />

      <form onSubmit={save} className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby="add-material">
        <h2 id="add-material" className="text-lg font-semibold text-slate-900">Add an entry</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="m-project" className="block text-xs text-slate-500 mb-1">Project</label>
            <select id="m-project" name="projectId" required className={field}>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="m-date" className="block text-xs text-slate-500 mb-1">Date</label>
            <input id="m-date" name="date" type="date" required max={today} defaultValue={today} className={field} />
          </div>
          <div>
            <label htmlFor="m-desc" className="block text-xs text-slate-500 mb-1">Material</label>
            <input id="m-desc" name="description" required maxLength={200} placeholder="e.g. ISMB 300 beams and plates" className={field} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {WEIGHTS.map(([k, label]) => (
            <div key={k}>
              <label htmlFor={`m-${k}`} className="block text-xs text-slate-500 mb-1">{label}</label>
              <input id={`m-${k}`} name={k} type="number" min="0" step="any" inputMode="decimal" className={field} />
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="m-note" className="block text-xs text-slate-500 mb-1">Note (optional)</label>
          <input id="m-note" name="note" maxLength={500} className={field} />
        </div>
        <div className="flex items-center justify-end gap-3">
          {message && <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>}
          <button type="submit" disabled={busy || projects.length === 0} className="press h-10 px-4 btn-spatial-blue text-sm cursor-pointer disabled:opacity-50">{busy ? "Adding…" : "Add entry"}</button>
        </div>
      </form>

      <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="wastage">
        <h2 id="wastage" className="p-5 pb-3 text-lg font-semibold text-slate-900">Wastage by project</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-3 px-5 font-normal">Project</th>
                <th className="py-3 px-3 text-right font-normal">Issued (kg)</th>
                <th className="py-3 px-3 text-right font-normal">Used (kg)</th>
                <th className="py-3 px-3 text-right font-normal">Scrap (kg)</th>
                <th className="py-3 px-3 text-right font-normal">Unaccounted (kg)</th>
                <th className="py-3 px-5 text-right font-normal">Wastage</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} className="border-t border-[var(--line)]">
                  <td className="py-3 px-5">
                    <div className="text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.code}</div>
                  </td>
                  {p.material ? (
                    <>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{kg(p.material.issued)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{kg(p.material.used)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{kg(p.material.scrap)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-900">{kg(p.material.unaccounted)}</td>
                      <td className="py-3 px-5 text-right text-xs">
                        {p.material.pct === null ? <span className="text-slate-400">—</span> : <StatusDot tone={p.material.pct > WASTAGE_LIMIT_PCT ? "bad" : "good"}>{p.material.pct}%</StatusDot>}
                      </td>
                    </>
                  ) : (
                    <td colSpan={5} className="py-3 px-5 text-right text-xs text-slate-400">No entries yet</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {entries.length > 0 && (
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="recent-material">
          <h2 id="recent-material" className="p-5 pb-3 text-lg font-semibold text-slate-900">Recent entries</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-5 font-normal">Date</th>
                  <th className="py-3 px-3 font-normal">Material</th>
                  {WEIGHTS.map(([k, label]) => <th key={k} className="py-3 px-3 text-right font-normal">{label.split(" (")[0].split(",")[0]}</th>)}
                </tr>
              </thead>
              <tbody>
                {entries.map((m) => (
                  <tr key={m.id} className="border-t border-[var(--line)]">
                    <td className="py-3 px-5 whitespace-nowrap text-slate-600">{shortDate(m.entry_date)}</td>
                    <td className="py-3 px-3">
                      <div className="text-slate-900">{m.description}</div>
                      <div className="text-xs text-slate-500">{[name(m.project_id), m.note].filter(Boolean).join(" · ")}</div>
                    </td>
                    {WEIGHTS.map(([k]) => <td key={k} className="py-3 px-3 text-right tabular-nums text-slate-600">{m[`${k}_kg`] ? kg(m[`${k}_kg`]) : "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
