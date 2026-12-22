import { isBefore, parseISO, startOfDay } from "date-fns";

export interface ProjectMilestoneItem {
  id: string;
  title: string;
  plannedDate?: string | null;
  actualDate?: string | null;
  status: "pending" | "done";
  delayReason?: string | null;
  delayNote?: string | null;
}

export interface ProjectRuleInput {
  status: "active" | "on_hold" | "closed" | "cancelled";
  plannedCompletionDate: string;
  milestones?: ProjectMilestoneItem[];
}

/**
 * Rule R1: Delayed project.
 * Status is `active` AND:
 * - planned_completion_date < today
 * OR
 * - at least one milestone is `pending` with planned_date < today.
 */
export function isProjectDelayed(
  project: ProjectRuleInput,
  currentDate: Date = new Date()
): { isDelayed: boolean; reason?: "project_overdue" | "milestone_overdue" } {
  if (project.status !== "active") {
    return { isDelayed: false };
  }

  const today = startOfDay(currentDate);

  // Check project completion date
  const projectPlanned = startOfDay(parseISO(project.plannedCompletionDate));
  if (isBefore(projectPlanned, today)) {
    return { isDelayed: true, reason: "project_overdue" };
  }

  // Check milestones
  if (project.milestones && project.milestones.length > 0) {
    const hasOverdueMilestone = project.milestones.some((m) => {
      if (m.status === "pending" && m.plannedDate) {
        const milestonePlanned = startOfDay(parseISO(m.plannedDate));
        return isBefore(milestonePlanned, today);
      }
      return false;
    });

    if (hasOverdueMilestone) {
      return { isDelayed: true, reason: "milestone_overdue" };
    }
  }

  return { isDelayed: false };
}

/**
 * Rule R2: Progress display.
 * Displays "X of Y milestones done".
 * CRITICAL RULE (PROJECT_BRIEF.md R2): Never format as a percentage.
 */
export function formatMilestoneProgress(milestones: ProjectMilestoneItem[] = []): string {
  if (milestones.length === 0) {
    return "0 of 0 milestones done";
  }

  const doneCount = milestones.filter((m) => m.status === "done").length;
  const totalCount = milestones.length;

  return `${doneCount} of ${totalCount} milestones done`;
}

export type TonsDone = { detailed: number; fabricated: number; erected: number; incidents: number };

type TonsRow = {
  project_id: string;
  tons_detailed: number | string;
  tons_fabricated: number | string;
  tons_erected: number | string;
  safety_incidents: number;
};

/** Adds up the daily progress reports into tons done per project (summed in hundredths so 0.1 + 0.2 stays 0.3). */
export function sumTonsByProject(rows: TonsRow[]): Record<string, TonsDone> {
  const cents: Record<string, TonsDone> = {};
  for (const r of rows) {
    const t = (cents[r.project_id] ??= { detailed: 0, fabricated: 0, erected: 0, incidents: 0 });
    t.detailed += Math.round(Number(r.tons_detailed) * 100);
    t.fabricated += Math.round(Number(r.tons_fabricated) * 100);
    t.erected += Math.round(Number(r.tons_erected) * 100);
    t.incidents += r.safety_incidents;
  }
  for (const t of Object.values(cents)) {
    t.detailed /= 100;
    t.fabricated /= 100;
    t.erected /= 100;
  }
  return cents;
}

/** Share of the project's steel weight done, capped at 100; null while the weight is not set. */
export function tonsPercent(done: number, steelTons: number | null) {
  return steelTons ? Math.min(100, Math.round((done / steelTons) * 100)) : null;
}

export const ACTIVITIES = [
  { key: "detailed", label: "Detailing" },
  { key: "fabricated", label: "Fabrication" },
  { key: "erected", label: "Erection" },
] as const;
export type ActivityKey = (typeof ACTIVITIES)[number]["key"];
/** Job tracker: on track while done is no more than 5% of the job behind plan; wastage above 3% needs a check. */
export const SCHEDULE_SLACK_PCT = 5;
export const WASTAGE_LIMIT_PCT = 3;

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** Monday of the week the date falls in (YYYY-MM-DD in, YYYY-MM-DD out). */
export function weekStartOf(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Tons that should be done by today if work runs evenly from start to finish (both days counted); null without a plan. */
export function plannedByDate(total: number | null, start: string | null, finish: string | null, today: string) {
  if (!total || !start || !finish) return null;
  const share = Math.min(1, Math.max(0, (day(today) - day(start) + 1) / (day(finish) - day(start) + 1)));
  return Math.round(total * share * 100) / 100;
}

/** Behind plan when done trails planned by more than the slack (a share of the whole job, as in the tracker). */
export function isBehind(done: number, planned: number | null, total: number | null) {
  return planned !== null && !!total && planned - done > (total * SCHEDULE_SLACK_PCT) / 100;
}

/** Unaccounted steel = issued − used − scrap returned; wastage is that share of what was issued. */
export function wastage(issued: number, used: number, scrap: number) {
  const unaccounted = Math.round((issued - used - scrap) * 100) / 100;
  return { unaccounted, pct: issued > 0 ? Math.round((unaccounted / issued) * 1000) / 10 : null };
}
