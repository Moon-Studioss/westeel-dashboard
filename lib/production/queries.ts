import { createClient } from "@/lib/supabase/server";
import { ACTIVITIES, ActivityKey, addDays, isBehind, isProjectDelayed, plannedByDate, wastage, weekStartOf } from "@/lib/rules/projects";
import type { DelayReason } from "@/lib/projects/types";

export type WeeklyUpdate = {
  id: string;
  project_id: string;
  week_start: string;
  percent_complete: number;
  delay_reason: DelayReason | null;
  delay_note: string | null;
  note: string | null;
  updated_at: string;
};

export type MaterialEntry = {
  id: string;
  project_id: string;
  entry_date: string;
  description: string;
  received_kg: number;
  issued_kg: number;
  used_kg: number;
  scrap_kg: number;
  note: string | null;
};

type Plan = Record<ActivityKey, { start: string | null; finish: string | null }>;

export type ProductionRow = {
  id: string;
  code: string;
  name: string;
  steel_tons: number | null;
  planned_completion_date: string;
  is_delayed: boolean;
  plan: Plan;
  done: Record<ActivityKey | "rework", number>;
  planned: Record<ActivityKey, number | null>;
  behind: ActivityKey[];
  week: { fabricated: number; erected: number; days: string[] };
  update: WeeklyUpdate | null;
  updatedThisWeek: boolean;
  lastDelay: { reason: DelayReason | null; note: string | null; date: string } | null;
  manDays: number;
  incidentsThisMonth: number;
  drawingsPending: number;
  material: { issued: number; used: number; scrap: number; unaccounted: number; pct: number | null } | null;
};

const n = (v: unknown) => Number(v ?? 0);
const add = (a: number, b: unknown) => Math.round((a + n(b)) * 100) / 100;

/**
 * Active projects with plan against tons done, this week's reporting, the latest weekly update, open drawings and
 * material wastage. Reads through the caller's session, so the owner and the Project Manager see the same thing.
 * shortcut: reads every daily report and material entry; move the sums into a SQL view once there are thousands.
 */
export async function getProductionData(today: string) {
  const supabase = await createClient();
  const weekStart = weekStartOf(today);
  const [projects, reports, updates, drawings, materials] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name, steel_tons, status, planned_completion_date, detailing_start, detailing_finish, fabrication_start, fabrication_finish, erection_start, erection_finish, project_milestones(status, planned_date)")
      .eq("status", "active")
      .eq("is_archived", false)
      .order("planned_completion_date"),
    supabase
      .from("site_reports")
      .select("project_id, report_date, tons_detailed, tons_fabricated, tons_erected, tons_rework, safety_incidents, own_headcount, subcontractor_headcount, delay_reason, problems_delays")
      .order("report_date"),
    supabase.from("weekly_updates").select("id, project_id, week_start, percent_complete, delay_reason, delay_note, note, updated_at").order("week_start", { ascending: false }),
    supabase.from("documents").select("project_id").eq("category", "drawing").eq("review_status", "pending").eq("is_archived", false),
    supabase.from("material_entries").select("project_id, issued_kg, used_kg, scrap_kg"),
  ]);
  for (const r of [projects, reports, updates, drawings, materials]) if (r.error) throw new Error(r.error.message);

  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart, (i - 7) * 7));
  const weekly = weeks.map((w) => ({ label: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${w}T00:00:00Z`)), a: 0, b: 0 }));
  const month = today.slice(0, 7);

  const rows: ProductionRow[] = (projects.data ?? []).map((p) => {
    const steel = p.steel_tons === null ? null : n(p.steel_tons);
    const plan: Plan = {
      detailed: { start: p.detailing_start, finish: p.detailing_finish },
      fabricated: { start: p.fabrication_start, finish: p.fabrication_finish },
      erected: { start: p.erection_start, finish: p.erection_finish },
    };
    const mine = (reports.data ?? []).filter((r) => r.project_id === p.id);
    const done = { detailed: 0, fabricated: 0, erected: 0, rework: 0 };
    const week = { fabricated: 0, erected: 0, days: [] as string[] };
    let manDays = 0;
    let incidentsThisMonth = 0;
    let lastDelay: ProductionRow["lastDelay"] = null;
    for (const r of mine) {
      done.detailed = add(done.detailed, r.tons_detailed);
      done.fabricated = add(done.fabricated, r.tons_fabricated);
      done.erected = add(done.erected, r.tons_erected);
      done.rework = add(done.rework, r.tons_rework);
      manDays += n(r.own_headcount) + n(r.subcontractor_headcount);
      if (r.report_date.startsWith(month)) incidentsThisMonth += n(r.safety_incidents);
      if (r.delay_reason || r.problems_delays) lastDelay = { reason: r.delay_reason, note: r.problems_delays, date: r.report_date };
      if (r.report_date >= weekStart) {
        week.fabricated = add(week.fabricated, r.tons_fabricated);
        week.erected = add(week.erected, r.tons_erected);
        if (!week.days.includes(r.report_date)) week.days.push(r.report_date);
      }
      const w = weeks.indexOf(weekStartOf(r.report_date));
      if (w >= 0) {
        weekly[w].a = add(weekly[w].a, r.tons_fabricated);
        weekly[w].b = add(weekly[w].b, r.tons_erected);
      }
    }
    const planned = Object.fromEntries(ACTIVITIES.map(({ key }) => [key, plannedByDate(steel, plan[key].start, plan[key].finish, today)])) as ProductionRow["planned"];
    const update = (updates.data ?? []).find((u) => u.project_id === p.id) ?? null;
    const mat = (materials.data ?? []).filter((m) => m.project_id === p.id);
    const issued = mat.reduce((s, m) => add(s, m.issued_kg), 0);
    const used = mat.reduce((s, m) => add(s, m.used_kg), 0);
    const scrap = mat.reduce((s, m) => add(s, m.scrap_kg), 0);

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      steel_tons: steel,
      planned_completion_date: p.planned_completion_date,
      is_delayed: isProjectDelayed(
        {
          status: "active",
          plannedCompletionDate: p.planned_completion_date,
          milestones: (p.project_milestones ?? []).map((m, i) => ({ id: String(i), title: "", status: m.status, plannedDate: m.planned_date })),
        },
        new Date(`${today}T00:00:00`),
      ).isDelayed,
      plan,
      done,
      planned,
      behind: ACTIVITIES.filter(({ key }) => isBehind(done[key], planned[key], steel)).map(({ key }) => key),
      week,
      update: update ? { ...update, percent_complete: n(update.percent_complete) } : null,
      updatedThisWeek: update?.week_start === weekStart,
      lastDelay,
      manDays,
      incidentsThisMonth,
      drawingsPending: (drawings.data ?? []).filter((d) => d.project_id === p.id).length,
      material: mat.length ? { issued, used, scrap, ...wastage(issued, used, scrap) } : null,
    };
  });

  return { weekStart, rows, weekly };
}

export async function getWeeklyUpdates(weekStart: string): Promise<WeeklyUpdate[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("weekly_updates").select("id, project_id, week_start, percent_complete, delay_reason, delay_note, note, updated_at").eq("week_start", weekStart);
  if (error) throw new Error(error.message);
  return (data ?? []).map((u) => ({ ...u, percent_complete: n(u.percent_complete) }));
}

export async function getMaterialEntries(): Promise<MaterialEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("material_entries")
    .select("id, project_id, entry_date, description, received_kg, issued_kg, used_kg, scrap_kg, note")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []).map((m) => ({ ...m, received_kg: n(m.received_kg), issued_kg: n(m.issued_kg), used_kg: n(m.used_kg), scrap_kg: n(m.scrap_kg) }));
}
