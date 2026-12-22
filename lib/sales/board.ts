import { createClient } from "@/lib/supabase/server";
import { getIstDateString } from "@/lib/rules/alerts";
import { fyStart, lastMonths } from "@/lib/rules/accounts";
import { addDays, weekStartOf } from "@/lib/rules/projects";
import { STALE_QUOTE_DAYS, WIN_REASONS, needsOwnerApproval, perTon, quoteIsLate, winRate, type WinReason } from "@/lib/rules/sales";
import { getMinMarginPerTon } from "@/lib/settings/flags";
import { rupeesToPaise } from "@/lib/money";
import type { SalesTeamMember } from "./types";

const istDay = (ts: string) => getIstDateString(new Date(ts));
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
type Named = { name: string } | { name: string }[] | null;
const nameOf = (v: Named) => (Array.isArray(v) ? v[0]?.name : v?.name) ?? null;

export type BoardQuote = {
  id: string;
  enquiry_id: string;
  quote_number: string;
  title: string;
  customer: string | null;
  amount: number;
  tons: number | null;
  rate: number | null;
  margin: number | null;
  status: string;
  approval_status: string | null;
  needsApproval: boolean;
  daysOut: number | null;
  stale: boolean;
};

export async function getSalesTeam(): Promise<SalesTeamMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("sales_team").select("id, name, role, is_active").order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * Everything the Sales Manager works from and the owner reviews: quotes to send within 48 hours, follow-ups due,
 * open quotes with rate and margin per ton, the funnel, why deals were won or lost, month by month figures and the
 * team's calls and visits this week. Read through the caller's session.
 * shortcut: reads every enquiry and quote; move the sums into SQL once there are thousands.
 */
export async function getSalesBoard(today: string) {
  const supabase = await createClient();
  const now = Date.now();
  const weekStart = weekStartOf(today);
  const fy = fyStart(today);
  const months = lastMonths(today, 6);
  const [enqRes, quoteRes, followRes, team, minMargin] = await Promise.all([
    supabase
      .from("enquiries")
      .select("id, title, status, created_at, next_followup_date, handled_by, win_reason, lost_at, project_id, customer:customers(name), lost_reason:lost_reasons(name)")
      .eq("is_archived", false)
      .order("created_at"),
    supabase.from("quotations").select("id, enquiry_id, quote_number, amount_excl_gst, steel_tons, estimated_cost, status, sent_at, accepted_at, approval_status").order("created_at"),
    supabase
      .from("enquiry_followups")
      .select("kind, followup_date, done_by, creator:profiles!enquiry_followups_created_by_fkey(full_name)")
      .gte("followup_date", weekStart)
      .lte("followup_date", today),
    getSalesTeam(),
    getMinMarginPerTon(),
  ]);
  for (const r of [enqRes, quoteRes, followRes]) if (r.error) throw new Error(r.error.message);
  const enquiries = enqRes.data ?? [];
  const quotes = quoteRes.data ?? [];
  const byId = new Map(enquiries.map((e) => [e.id, e]));

  // First quote sent and the winning quote, per enquiry.
  const firstSent = new Map<string, string>();
  const winning = new Map<string, (typeof quotes)[number]>();
  for (const q of quotes) {
    const sent = firstSent.get(q.enquiry_id);
    if (q.sent_at && (!sent || q.sent_at < sent)) firstSent.set(q.enquiry_id, q.sent_at);
    const won = winning.get(q.enquiry_id);
    if (q.status === "accepted" && q.accepted_at && (!won || q.accepted_at < won.accepted_at)) winning.set(q.enquiry_id, q);
  }
  const wonOn = (id: string) => (winning.get(id)?.accepted_at ? istDay(winning.get(id)!.accepted_at!) : null);
  const lostOn = (e: (typeof enquiries)[number]) => (e.status === "lost" && e.lost_at ? istDay(e.lost_at) : null);
  // Still being worked: not lost and no accepted quote (a won deal stays "quoted" until the owner makes it a project).
  const live = enquiries.filter((e) => (e.status === "open" || e.status === "quoted") && !winning.has(e.id));

  const toQuote = live
    .filter((e) => !firstSent.has(e.id))
    .map((e) => ({ id: e.id, title: e.title, customer: nameOf(e.customer), created_at: e.created_at, late: quoteIsLate(e.created_at, null, now) }));

  const followUps = live
    .filter((e) => e.next_followup_date && e.next_followup_date <= today)
    .map((e) => ({ id: e.id, title: e.title, customer: nameOf(e.customer), date: e.next_followup_date as string, late: e.next_followup_date! < today }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const open: BoardQuote[] = quotes
    .filter((q) => ["draft", "sent", "negotiating"].includes(q.status) && byId.has(q.enquiry_id) && byId.get(q.enquiry_id)!.status !== "lost")
    .map((q) => {
      const e = byId.get(q.enquiry_id)!;
      const pt = perTon(q);
      const daysOut = q.sent_at ? daysBetween(istDay(q.sent_at), today) : null;
      return {
        id: q.id,
        enquiry_id: q.enquiry_id,
        quote_number: q.quote_number,
        title: e.title,
        customer: nameOf(e.customer),
        amount: Number(q.amount_excl_gst),
        tons: q.steel_tons === null ? null : Number(q.steel_tons),
        rate: pt?.rate ?? null,
        margin: pt?.margin ?? null,
        status: q.status,
        approval_status: q.approval_status,
        needsApproval: q.status === "draft" && needsOwnerApproval(q, minMargin),
        daysOut,
        stale: daysOut !== null && daysOut >= STALE_QUOTE_DAYS,
      };
    });

  const wonToConvert = [...winning.values()]
    .filter((q) => byId.has(q.enquiry_id) && !byId.get(q.enquiry_id)!.project_id)
    .map((q) => ({ id: q.id, quote_number: q.quote_number, title: byId.get(q.enquiry_id)!.title, customer: nameOf(byId.get(q.enquiry_id)!.customer), amount: Number(q.amount_excl_gst) }));

  // This financial year: funnel and reasons.
  const fyEnquiries = enquiries.filter((e) => istDay(e.created_at) >= fy);
  const wonFy = enquiries.filter((e) => (wonOn(e.id) ?? "") >= fy);
  const lostFy = enquiries.filter((e) => (lostOn(e) ?? "") >= fy);
  const count = (labels: (string | null)[]) => {
    const m = new Map<string, number>();
    for (const l of labels) m.set(l ?? "Reason not given", (m.get(l ?? "Reason not given") ?? 0) + 1);
    return [...m].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
  };
  const weighted = (qs: (typeof quotes)[number][], what: "rate" | "margin") => {
    const ok = qs.filter((q) => Number(q.steel_tons) > 0 && (what === "rate" || q.estimated_cost !== null));
    const tons = ok.reduce((s, q) => s + Number(q.steel_tons), 0);
    if (!tons) return null;
    return Math.round(ok.reduce((s, q) => s + Number(q.amount_excl_gst) - (what === "margin" ? Number(q.estimated_cost) : 0), 0) / tons);
  };
  const wonQuotesFy = wonFy.map((e) => winning.get(e.id)!);

  const monthly = months.map((m) => {
    const won = enquiries.filter((e) => wonOn(e.id)?.startsWith(m)).length;
    const lost = enquiries.filter((e) => lostOn(e)?.startsWith(m)).length;
    return {
      month: m,
      enquiries: enquiries.filter((e) => istDay(e.created_at).startsWith(m)).length,
      quoted: quotes.filter((q) => q.sent_at && istDay(q.sent_at).startsWith(m)).length,
      won,
      lost,
      winRate: winRate(won, lost),
      quotedRate: weighted(quotes.filter((q) => q.sent_at && istDay(q.sent_at).startsWith(m)), "rate"),
      wonRate: weighted([...winning.values()].filter((q) => istDay(q.accepted_at!).startsWith(m)), "rate"),
    };
  });

  // Calls and visits this week, per team member (or whoever logged it).
  const memberName = new Map(team.map((t) => [t.id, t.name]));
  const activity = new Map<string, { name: string; role: string | null; calls: number; visits: number; leads: number }>();
  const row = (key: string, name: string, role: string | null) => {
    if (!activity.has(key)) activity.set(key, { name, role, calls: 0, visits: 0, leads: 0 });
    return activity.get(key)!;
  };
  for (const t of team.filter((t) => t.is_active)) row(t.id, t.name, t.role);
  for (const f of followRes.data ?? []) {
    const r = f.done_by ? row(f.done_by, memberName.get(f.done_by) ?? "Former team member", team.find((t) => t.id === f.done_by)?.role ?? null) : row("self", (Array.isArray(f.creator) ? f.creator[0]?.full_name : (f.creator as { full_name: string } | null)?.full_name) ?? "Office", null);
    if (f.kind === "site_visit" || f.kind === "meeting") r.visits++;
    else r.calls++;
  }
  for (const e of live) if (e.handled_by && activity.has(e.handled_by)) activity.get(e.handled_by)!.leads++;

  const decidedFy = wonFy.length + lostFy.length;
  return {
    today,
    minMargin,
    toQuote,
    followUps,
    open,
    wonToConvert,
    quotesOutValue: open.filter((q) => q.status !== "draft").reduce((s, q) => s + rupeesToPaise(q.amount), 0),
    funnel: {
      received: fyEnquiries.length,
      quoted: fyEnquiries.filter((e) => firstSent.has(e.id)).length,
      won: fyEnquiries.filter((e) => winning.has(e.id)).length,
      lost: fyEnquiries.filter((e) => e.status === "lost").length,
    },
    winRateFy: winRate(wonFy.length, lostFy.length),
    decidedFy,
    wonFy: wonFy.length,
    marginPerTonFy: weighted(wonQuotesFy, "margin"),
    onTimeQuotes: (() => {
      const sentFy = fyEnquiries.filter((e) => firstSent.has(e.id));
      return { sent: sentFy.length, onTime: sentFy.filter((e) => !quoteIsLate(e.created_at, firstSent.get(e.id)!, now)).length };
    })(),
    reasons: {
      won: count(wonFy.map((e) => (e.win_reason ? WIN_REASONS[e.win_reason as WinReason] : null))),
      lost: count(lostFy.map((e) => nameOf(e.lost_reason))),
    },
    monthly,
    weekStart,
    weekEnd: addDays(weekStart, 6),
    team: [...activity].map(([key, v]) => ({ key, ...v })),
    members: team,
    openLeads: live.map((e) => ({ id: e.id, title: e.title, customer: nameOf(e.customer), handled_by: e.handled_by as string | null, status: e.status })),
  };
}

export type SalesBoardData = Awaited<ReturnType<typeof getSalesBoard>>;

/** Owner only: contract value of running projects (with approved variations) and how much is still to be invoiced. */
export async function getOrderBook() {
  const supabase = await createClient();
  const [projects, comm, vars, inv] = await Promise.all([
    supabase.from("projects").select("id").in("status", ["active", "on_hold"]).eq("is_archived", false),
    supabase.from("project_commercials").select("project_id, contract_value_excl_gst"),
    supabase.from("variation_orders").select("project_id, amount_excl_gst").eq("status", "approved"),
    supabase.from("invoices").select("project_id, amount_excl_gst").eq("is_cancelled", false),
  ]);
  for (const r of [projects, comm, vars, inv]) if (r.error) throw new Error(r.error.message);
  const ids = new Set((projects.data ?? []).map((p) => p.id));
  const total = (rows: { project_id: string; value: number | string | null }[]) => rows.filter((r) => ids.has(r.project_id)).reduce((s, r) => s + rupeesToPaise(r.value ?? 0), 0);
  const contract =
    total((comm.data ?? []).map((r) => ({ project_id: r.project_id, value: r.contract_value_excl_gst }))) +
    total((vars.data ?? []).map((r) => ({ project_id: r.project_id, value: r.amount_excl_gst })));
  const billed = total((inv.data ?? []).map((r) => ({ project_id: r.project_id, value: r.amount_excl_gst })));
  return { projects: ids.size, contractPaise: contract, billedPaise: billed, toBillPaise: Math.max(0, contract - billed) };
}
