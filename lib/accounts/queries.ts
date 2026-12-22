import { createClient } from "@/lib/supabase/server";
import { rupeesToPaise } from "@/lib/money";
import { computeBillCalculation, getTodayISTString, type BillInput } from "@/lib/rules/costs";
import { fyStart, lastMonths, sumBy } from "@/lib/rules/accounts";
import { topParts } from "@/lib/overview/chart-parts";

const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

/** Owner's accounts page: money in/out by month, spend by category, vendor dues and this month's GST/TDS. */
export async function getAccountsData() {
  const supabase = await createClient();
  const today = getTodayISTString();
  const months = lastMonths(today, 6);
  const thisMonth = months[months.length - 1];
  const from = `${months[0]}-01`;
  const fy = fyStart(today);

  const [receiptsRes, paymentsRes, cashRes, billsRes, invoicesRes] = await Promise.all([
    supabase.from("receipts").select("receipt_date, amount_received, tds_amount").gte("receipt_date", from),
    supabase.from("bill_payments").select("id, bill_id, payment_date, amount_paid, tds_amount"),
    supabase.from("company_cash_items").select("direction, category, amount, expected_date, status").neq("status", "cancelled").gte("expected_date", from),
    supabase
      .from("bills")
      .select("id, project_id, category_id, vendor_name, bill_number, bill_date, due_date, amount_excl_gst, gst_amount, is_cancelled, cost_categories(name)")
      .eq("is_cancelled", false),
    supabase.from("invoices").select("invoice_date, amount_excl_gst, gst_amount").eq("is_cancelled", false).gte("invoice_date", fy < from ? fy : from),
  ]);
  // Money screens must not show a false zero, so a failed read stops the page.
  const failed = [receiptsRes, paymentsRes, cashRes, billsRes, invoicesRes].find((r) => r.error);
  if (failed) throw new Error(`Accounts data could not be loaded: ${failed.error?.message}`);

  const receipts = receiptsRes.data!;
  const payments = paymentsRes.data!;
  const allCash = cashRes.data!;
  const cash = allCash.filter((c) => c.status === "done");
  const invoices = invoicesRes.data!;
  const bills = billsRes.data!;
  const p = (v: number | string | null) => rupeesToPaise(v ?? 0);

  const moneyIn = sumBy(
    [...receipts.map((r) => ({ d: r.receipt_date, v: p(r.amount_received) })), ...cash.filter((c) => c.direction === "inflow").map((c) => ({ d: c.expected_date, v: p(c.amount) }))],
    (r) => r.d.slice(0, 7),
    (r) => r.v
  );
  const moneyOut = sumBy(
    [...payments.filter((x) => x.payment_date >= from).map((x) => ({ d: x.payment_date, v: p(x.amount_paid) })), ...cash.filter((c) => c.direction === "outflow").map((c) => ({ d: c.expected_date, v: p(c.amount) }))],
    (r) => r.d.slice(0, 7),
    (r) => r.v
  );

  const spend = sumBy(
    bills.filter((b) => b.bill_date >= fy),
    (b) => (b.cost_categories as unknown as { name: string } | null)?.name ?? "Other",
    (b) => p(b.amount_excl_gst)
  );

  const dues = new Map<string, { vendor: string; bills: number; owed: number; overdue: number }>();
  for (const b of bills) {
    const c = computeBillCalculation(b as BillInput, payments, today);
    if (c.outstandingPaise <= 0) continue;
    const d = dues.get(c.vendorName) ?? { vendor: c.vendorName, bills: 0, owed: 0, overdue: 0 };
    d.bills += 1;
    d.owed += c.outstandingPaise;
    if (c.isOverdue) d.overdue += c.outstandingPaise;
    dues.set(c.vendorName, d);
  }

  const inMonth = (d: string) => d.startsWith(thisMonth);
  const total = <T,>(rows: T[], v: (r: T) => number) => rows.reduce((s, r) => s + v(r), 0);

  return {
    monthLabel: MONTH.format(new Date(`${thisMonth}-01T00:00:00Z`)),
    /** Invoiced, excl. GST. */
    revenue: {
      month: total(invoices.filter((i) => inMonth(i.invoice_date)), (i) => p(i.amount_excl_gst)),
      fy: total(invoices.filter((i) => i.invoice_date >= fy), (i) => p(i.amount_excl_gst)),
    },
    /** Company overheads this month (planned and paid), taxes left out: measured against the owner's target. */
    fixedCosts: total(allCash.filter((c) => c.direction === "outflow" && c.category !== "Statutory" && inMonth(c.expected_date)), (c) => p(c.amount)),
    monthly: months.map((k) => ({ label: MONTH.format(new Date(`${k}-01T00:00:00Z`)), a: moneyIn.get(k) ?? 0, b: moneyOut.get(k) ?? 0 })),
    spendByCategory: topParts([...spend].map(([label, value]) => ({ label, value }))),
    vendorDues: [...dues.values()].sort((a, b) => b.owed - a.owed),
    tax: {
      gstOnSales: total(invoices.filter((i) => inMonth(i.invoice_date)), (i) => p(i.gst_amount)),
      gstOnBills: total(bills.filter((b) => inMonth(b.bill_date)), (b) => p(b.gst_amount)),
      tdsByCustomers: total(receipts.filter((r) => inMonth(r.receipt_date)), (r) => p(r.tds_amount)),
      tdsOnVendors: total(payments.filter((x) => inMonth(x.payment_date)), (x) => p(x.tds_amount)),
    },
  };
}

export type AccountsData = Awaited<ReturnType<typeof getAccountsData>>;

export type PaymentApproval = {
  id: string;
  amount: number;
  note: string | null;
  status: "pending" | "approved" | "rejected" | "used";
  created_at: string;
  bill_id: string;
  bill: { bill_number: string; vendor_name: string; project: { code: string; name: string } | null } | null;
  requester: { full_name: string } | null;
};

/** Payment approval requests, newest first. */
export async function getPaymentApprovals(): Promise<PaymentApproval[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payment_approvals")
    .select("id, amount, note, status, created_at, bill_id, bill:bill_id(bill_number, vendor_name, project:project_id(code, name)), requester:requested_by(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Payment approvals could not be loaded: ${error.message}`);
  return (data ?? []) as unknown as PaymentApproval[];
}

export type MonthClose = {
  month: string;
  tds_on: string | null;
  gstr1_on: string | null;
  gstr3b_on: string | null;
  bank_on: string | null;
  closed_on: string | null;
  note: string | null;
};

export async function getMonthCloses(): Promise<MonthClose[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("month_closes")
    .select("month, tds_on, gstr1_on, gstr3b_on, bank_on, closed_on, note")
    .order("month", { ascending: false })
    .limit(24);
  if (error) throw new Error(`Monthly close could not be loaded: ${error.message}`);
  return data ?? [];
}

/** Choices for the bill and expense forms: active projects, active cost categories, open purchase orders. */
export async function getMoneyEntryOptions() {
  const supabase = await createClient();
  const [projects, categories, orders] = await Promise.all([
    supabase.from("projects").select("id, code, name").eq("status", "active").eq("is_archived", false).order("code"),
    supabase.from("cost_categories").select("id, name").eq("is_active", true).order("name"),
    supabase.from("vendor_orders").select("id, project_id, vendor_name, description").neq("fulfilment_status", "cancelled").order("order_date", { ascending: false }).limit(300),
  ]);
  return { projects: projects.data ?? [], categories: categories.data ?? [], orders: orders.data ?? [] };
}
