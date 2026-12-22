import { createClient } from "@/lib/supabase/server";
import type { DailyTarget } from "./types";

/** Targets for one IST date. RLS limits an employee to their own; the owner sees all. */
export async function getDailyTargets(date: string): Promise<DailyTarget[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_targets")
    .select("id, target_date, title, target_qty, unit, achieved_qty, note, assigned_to, assignee:assigned_to(full_name)")
    .eq("target_date", date)
    .order("created_at");
  if (error) {
    console.error("Error fetching daily targets:", error.message);
    return [];
  }
  return (data || []) as unknown as DailyTarget[];
}
