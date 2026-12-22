import "server-only";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const MFA_OFF_HOURS = 12;

/**
 * Developer switches. Defaults to "normal" (site open, 2FA on) when the table is missing or unreadable,
 * so a failure never weakens security. Dynamic: callers render per request.
 */
export async function getSiteFlags() {
  await connection();
  const { data } = await createAdminClient().from("site_flags").select("key, value");
  const f = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const until = typeof f.mfa_off_until === "string" ? new Date(f.mfa_off_until) : null;
  return {
    underConstruction: f.under_construction === true,
    /** When 2FA is switched off it switches itself back on after this time. */
    mfaOffUntil: until && until.getTime() > Date.now() ? until.toISOString() : null,
  };
}

export async function setSiteFlag(flag: "under_construction" | "mfa_off", on: boolean) {
  const row =
    flag === "under_construction"
      ? { key: "under_construction", value: on }
      : { key: "mfa_off_until", value: on ? new Date(Date.now() + MFA_OFF_HOURS * 3600_000).toISOString() : null };
  const { error } = await createAdminClient()
    .from("site_flags")
    .upsert({ ...row, updated_at: new Date().toISOString() });
  return error?.message ?? null;
}

/** The owner's money limits, in rupees; null = not set. Read on the server only (site_flags has no client access). */
export async function getAccountLimits() {
  const { data } = await createAdminClient().from("site_flags").select("key, value").in("key", ["payment_limit", "fixed_cost_target"]);
  const f = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const num = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
  return { paymentLimit: num(f.payment_limit), fixedCostTarget: num(f.fixed_cost_target) };
}

export async function setAccountLimits(limits: { paymentLimit: number | null; fixedCostTarget: number | null }) {
  const now = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("site_flags")
    .upsert([
      // value is NOT NULL: 0 means "not set".
      { key: "payment_limit", value: limits.paymentLimit ?? 0, updated_at: now },
      { key: "fixed_cost_target", value: limits.fixedCostTarget ?? 0, updated_at: now },
    ]);
  return error?.message ?? null;
}

/** The owner's minimum margin per ton on quotes, in rupees; null when not set. */
export async function getMinMarginPerTon() {
  const { data } = await createAdminClient().from("site_flags").select("value").eq("key", "min_margin_per_ton").maybeSingle();
  return typeof data?.value === "number" && data.value > 0 ? data.value : null;
}

export async function setMinMarginPerTon(rupees: number | null) {
  const { error } = await createAdminClient()
    .from("site_flags")
    // value is NOT NULL: 0 means "not set".
    .upsert({ key: "min_margin_per_ton", value: rupees ?? 0, updated_at: new Date().toISOString() });
  return error?.message ?? null;
}
