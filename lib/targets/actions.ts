"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CreateTargetSchema, UpdateAchievedSchema, CopyTargetsSchema } from "./types";

/** Server actions are public endpoints: confirm the caller is the signed-in owner. RLS checks again. */
async function ownerClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." } as const;
  const { data: isDir } = await supabase.rpc("is_director");
  if (!isDir) return { error: "Only the owner can set targets." } as const;
  return { supabase, user } as const;
}

function refresh() {
  revalidatePath("/admin/targets");
  revalidatePath("/admin");
  revalidatePath("/employee");
}

export async function createTargetAction(input: unknown) {
  const ctx = await ownerClient();
  if ("error" in ctx) return { error: ctx.error };
  const parsed = CreateTargetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the target details." };

  const { error } = await ctx.supabase.from("daily_targets").insert({ ...parsed.data, created_by: ctx.user.id });
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

export async function deleteTargetAction(id: string) {
  const ctx = await ownerClient();
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase.from("daily_targets").delete().eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

/** Repeats the most recent earlier day's targets on this day, with nothing achieved yet. */
export async function copyLastTargetsAction(input: unknown) {
  const ctx = await ownerClient();
  if ("error" in ctx) return { error: ctx.error };
  const parsed = CopyTargetsSchema.safeParse(input);
  if (!parsed.success) return { error: "Pick a date." };

  const { data: last } = await ctx.supabase
    .from("daily_targets")
    .select("target_date")
    .lt("target_date", parsed.data.to)
    .order("target_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return { error: "There are no earlier targets to copy." };

  const { data: source, error: readError } = await ctx.supabase
    .from("daily_targets")
    .select("assigned_to, title, target_qty, unit")
    .eq("target_date", last.target_date);
  if (readError || !source) return { error: readError?.message || "Could not read the earlier targets." };

  const { error } = await ctx.supabase
    .from("daily_targets")
    .insert(source.map((t) => ({ ...t, target_date: parsed.data.to, created_by: ctx.user.id })));
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

/** The person a target is for fills in what they achieved. RLS and a trigger stop them changing the target itself. */
export async function updateAchievedAction(input: unknown) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const parsed = UpdateAchievedSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check what you entered." };

  const { data, error } = await supabase
    .from("daily_targets")
    .update({ achieved_qty: parsed.data.achieved_qty, note: parsed.data.note, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: "This target is no longer there. Refresh the page." };
  refresh();
  return { success: true };
}
