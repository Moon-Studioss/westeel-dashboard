"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DELAY_REASONS } from "@/lib/projects/types";
import { getIstDateString } from "@/lib/rules/alerts";
import { addDays, weekStartOf } from "@/lib/rules/projects";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const text = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());
const kg = z.preprocess((v) => (v === "" || v === undefined ? 0 : v), z.coerce.number().min(0, "Weights cannot be negative").max(1e8));

/** Signed-in user, if they are the owner or the Project Manager. */
async function projectStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null };
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const ok = (roles || []).some((r) => r.role === "director" || r.role === "project_manager");
  return { supabase, user: ok ? user : null };
}

function refresh() {
  for (const p of ["/admin/production", "/admin", "/employee", "/employee/weekly-update", "/employee/materials"]) revalidatePath(p);
}

const WeeklySchema = z.object({
  projectId: z.string().uuid(),
  weekStart: isoDate,
  percent: z.coerce.number().int("Whole numbers only").min(0, "0 to 100").max(100, "0 to 100"),
  delayReason: z.preprocess((v) => (v === "" ? null : v), z.enum(DELAY_REASONS).nullable()),
  delayNote: text(1000),
  note: text(1000),
});

/** The Project Manager's weekly update for one project: % complete and what is holding it up. */
export async function saveWeeklyUpdateAction(input: Record<string, string>) {
  const parsed = WeeklySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the update." };
  const d = parsed.data;
  // Only this week or last week, so old weeks are not rewritten later.
  const thisWeek = weekStartOf(getIstDateString());
  if (d.weekStart !== thisWeek && d.weekStart !== addDays(thisWeek, -7)) {
    return { error: "Only this week or last week can be updated." };
  }
  if (d.delayReason && !d.delayNote) return { error: "Say what is causing the delay." };

  const { supabase, user } = await projectStaff();
  if (!user) return { error: "Only the owner or the Project Manager can do this." };

  const { error } = await supabase.from("weekly_updates").upsert(
    {
      project_id: d.projectId,
      week_start: d.weekStart,
      percent_complete: d.percent,
      delay_reason: d.delayReason,
      delay_note: d.delayReason ? d.delayNote : null,
      note: d.note ?? null,
      submitted_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,week_start" },
  );
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

const MaterialSchema = z
  .object({
    projectId: z.string().uuid("Pick a project"),
    date: isoDate,
    description: z.string().trim().min(1, "What material?").max(200),
    received: kg,
    issued: kg,
    used: kg,
    scrap: kg,
    note: text(500),
  })
  .refine((m) => m.received + m.issued + m.used + m.scrap > 0, "Enter at least one weight.");

/** One line in the material register (kg). */
export async function addMaterialEntryAction(input: Record<string, string>) {
  const parsed = MaterialSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the entry." };
  const m = parsed.data;
  if (m.date > getIstDateString()) return { error: "The date cannot be in the future." };

  const { supabase, user } = await projectStaff();
  if (!user) return { error: "Only the owner or the Project Manager can do this." };

  const { error } = await supabase.from("material_entries").insert({
    project_id: m.projectId,
    entry_date: m.date,
    description: m.description,
    received_kg: m.received,
    issued_kg: m.issued,
    used_kg: m.used,
    scrap_kg: m.scrap,
    note: m.note ?? null,
    created_by: user.id,
  });
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}
