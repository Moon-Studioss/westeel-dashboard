"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAccountLimits, setAccountLimits } from "@/lib/settings/flags";
import { formatPaise, paiseToRupeeString, rupeesToPaise } from "@/lib/money";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const optionalDate = z.preprocess((v) => (v === "" ? null : v), isoDate.nullable());

/** Signed-in user and whether they are the owner or the Accountant. */
async function whoAmI() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, isDirector: false, isAccounts: false };
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const r = (roles || []).map((x) => x.role as string);
  return { supabase, user, isDirector: r.includes("director"), isAccounts: r.includes("accounts") };
}

function refresh() {
  for (const p of ["/admin/accounts", "/admin/payables", "/admin/cashflow", "/admin", "/employee", "/employee/bills", "/employee/bank-balances", "/employee/month-close"]) {
    revalidatePath(p);
  }
}

const OFFICE_CATEGORIES = ["Payroll", "Rent", "EMI", "Statutory", "Operating Expenses", "Other"] as const;

const ExpenseSchema = z
  .object({
    kind: z.enum(["project", "office"]),
    date: isoDate,
    amount: z.coerce.number().positive("Enter the amount"),
    gst: z.coerce.number().min(0).default(0),
    paidTo: z.string().trim().min(1, "Who was paid?").max(200),
    description: z.string().trim().min(1, "What was it for?").max(500),
    voucher: z.string().trim().max(100).optional(),
    mode: z.enum(["bank_transfer", "cheque", "cash", "upi", "other"]),
    projectId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    officeCategory: z.enum(OFFICE_CATEGORIES).optional(),
  })
  .refine((e) => (e.kind === "project" ? !!e.projectId && !!e.categoryId : !!e.officeCategory), {
    message: "Pick the project and category",
  });

/**
 * An expense already paid. Project expense: a bill (direct expense) plus its payment, so it counts in the project's cost.
 * Office expense: a company cash item marked done, so it counts in fixed costs.
 */
export async function createExpenseAction(input: z.input<typeof ExpenseSchema>) {
  const { supabase, user, isDirector, isAccounts } = await whoAmI();
  if (!user || (!isDirector && !isAccounts)) return { error: "Only the owner or the Accountant can add expenses." };
  const parsed = ExpenseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const e = parsed.data;
  const totalPaise = rupeesToPaise(e.amount) + rupeesToPaise(e.gst);

  if (e.kind === "office") {
    const { error } = await supabase.from("company_cash_items").insert({
      direction: "outflow",
      category: e.officeCategory,
      description: `${e.paidTo}: ${e.description}${e.voucher ? ` (${e.voucher})` : ""}`,
      amount: paiseToRupeeString(totalPaise),
      expected_date: e.date,
      status: "done",
      created_by: user.id,
    });
    if (error) return { error: error.message };
    refresh();
    return { success: true };
  }

  // Checked first so a refused payment never leaves a bill behind; the database checks it again.
  const { paymentLimit } = await getAccountLimits();
  if (!isDirector && paymentLimit && totalPaise > paymentLimit * 100) {
    return { error: `Payments above ${formatPaise(paymentLimit * 100)} need the owner's approval. Add it as a bill and ask the owner to approve the payment.` };
  }

  const { data: bill, error: billError } = await supabase
    .from("bills")
    .insert({
      project_id: e.projectId,
      category_id: e.categoryId,
      bill_type: "direct_expense",
      vendor_name: e.paidTo,
      bill_number: e.voucher || `EXP-${e.date}`,
      bill_date: e.date,
      due_date: e.date,
      amount_excl_gst: e.amount,
      gst_amount: e.gst,
      is_cancelled: false,
      note: e.description,
    })
    .select("id")
    .single();
  if (billError) return { error: billError.message };

  const { error: payError } = await supabase.from("bill_payments").insert({
    bill_id: bill.id,
    payment_date: e.date,
    amount_paid: paiseToRupeeString(totalPaise),
    tds_amount: 0,
    mode: e.mode,
    reference: e.voucher || null,
    note: e.description,
  });
  if (payError) {
    await supabase.from("bills").update({ is_cancelled: true }).eq("id", bill.id);
    return { error: payError.message };
  }
  refresh();
  revalidatePath(`/x9admin/projects/${e.projectId}`);
  return { success: true };
}

const ApprovalRequestSchema = z.object({
  billId: z.string().uuid(),
  amount: z.coerce.number().positive("Enter the amount to pay"),
  note: z.string().trim().max(500).optional(),
});

export async function requestPaymentApprovalAction(input: z.input<typeof ApprovalRequestSchema>) {
  const { supabase, user, isDirector, isAccounts } = await whoAmI();
  if (!user || (!isDirector && !isAccounts)) return { error: "Only the Accountant can ask for a payment approval." };
  const parsed = ApprovalRequestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };

  const { data: open } = await supabase
    .from("payment_approvals")
    .select("status")
    .eq("bill_id", parsed.data.billId)
    .in("status", ["pending", "approved"])
    .limit(1);
  if (open?.length) return { error: open[0].status === "pending" ? "This bill is already waiting for the owner." : "This bill already has an approved payment. Record it first." };

  const { error } = await supabase.from("payment_approvals").insert({
    bill_id: parsed.data.billId,
    amount: parsed.data.amount,
    note: parsed.data.note || null,
    requested_by: user.id,
  });
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

export async function decidePaymentApprovalAction(id: string, approve: boolean) {
  const { supabase, user, isDirector } = await whoAmI();
  if (!user || !isDirector) return { error: "Only the owner approves payments." };
  if (!z.string().uuid().safeParse(id).success) return { error: "Unknown request" };
  const { data, error } = await supabase
    .from("payment_approvals")
    .update({ status: approve ? "approved" : "rejected", decided_by: user.id, decided_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: "This request was already decided." };
  refresh();
  return { success: true };
}

const MonthCloseSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pick a month"),
  tds_on: optionalDate,
  gstr1_on: optionalDate,
  gstr3b_on: optionalDate,
  bank_on: optionalDate,
  closed_on: optionalDate,
  note: z.string().trim().max(1000).optional(),
});

export async function saveMonthCloseAction(input: z.input<typeof MonthCloseSchema>) {
  const { supabase, user, isDirector, isAccounts } = await whoAmI();
  if (!user || (!isDirector && !isAccounts)) return { error: "Only the owner or the Accountant can update the monthly close." };
  const parsed = MonthCloseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const { error } = await supabase
    .from("month_closes")
    .upsert({ ...parsed.data, note: parsed.data.note || null, updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "month" });
  if (error) return { error: error.message };
  refresh();
  return { success: true };
}

const rupeesOrNone = z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().positive().max(1e10).nullable());
const LimitsSchema = z.object({ paymentLimit: rupeesOrNone, fixedCostTarget: rupeesOrNone });

export async function saveAccountLimitsAction(input: z.input<typeof LimitsSchema>) {
  const { user, isDirector } = await whoAmI();
  if (!user || !isDirector) return { error: "Only the owner sets limits." };
  const parsed = LimitsSchema.safeParse(input);
  if (!parsed.success) return { error: "Enter amounts in rupees, or leave blank for no limit." };
  const error = await setAccountLimits(parsed.data);
  if (error) return { error };
  refresh();
  return { success: true };
}
