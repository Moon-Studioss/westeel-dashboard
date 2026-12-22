import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatTile, StatusDot, shortDate } from "@/components/page-kit";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import type { BoardQuote, SalesBoardData } from "@/lib/sales/board";
import type { LostReasonItem } from "@/lib/sales/types";
import { QuoteActions } from "./quote-actions";

const card = "glass-panel rounded-2xl overflow-hidden";
const head = "p-5 pb-3 flex items-baseline justify-between gap-3";
const more = "text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0";
export const rs = (rupees: number) => formatPaise(rupeesToPaise(rupees), { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const monthLabel = (m: string) => new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

function quoteState(q: BoardQuote): { tone: "good" | "warn" | "bad" | "info" | "neutral"; word: string } {
  if (q.status === "draft") {
    if (q.approval_status === "requested") return { tone: "info", word: "With the owner" };
    if (q.approval_status === "approved") return { tone: "good", word: "Approved, not sent" };
    if (q.needsApproval) return { tone: "warn", word: "Below minimum margin" };
    return { tone: "neutral", word: "Draft" };
  }
  const out = q.daysOut === 0 ? "Sent today" : `Out ${q.daysOut} ${q.daysOut === 1 ? "day" : "days"}`;
  return q.stale ? { tone: "warn", word: `${out}, close or mark lost` } : { tone: "info", word: out };
}

/** Margin per MT against the owner's minimum. */
function MarginCell({ q, min }: { q: BoardQuote; min: number | null }) {
  if (q.tons === null) return <span className="text-xs text-slate-400">No weight</span>;
  if (q.margin === null) return <span className="text-xs text-slate-400">No cost</span>;
  if (!min) return <span className="text-slate-900">{rs(q.margin)}</span>;
  return <StatusDot tone={q.margin < min ? "bad" : "good"}>{rs(q.margin)}</StatusDot>;
}

export function QuoteTable({ quotes, min, owner, lostReasons }: { quotes: BoardQuote[]; min: number | null; owner?: boolean; lostReasons: LostReasonItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="py-3 px-5 font-normal">Quote</th>
            <th className="py-3 px-3 font-normal text-right">Value</th>
            <th className="py-3 px-3 font-normal text-right">Rate per MT</th>
            <th className="py-3 px-3 font-normal text-right">Margin per MT</th>
            <th className="py-3 px-3 font-normal">Status</th>
            <th className="py-3 px-5 font-normal text-right"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((q) => {
            const s = quoteState(q);
            return (
              <tr key={q.id} className="border-t border-[var(--line)] align-top">
                <td className="py-3 px-5">
                  <div className="text-slate-900">{q.title}</div>
                  <div className="text-xs text-slate-500 tabular-nums">{[q.quote_number, q.customer, q.tons !== null && `${q.tons} MT`].filter(Boolean).join(" · ")}</div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-900">{rs(q.amount)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-900">{q.rate !== null ? rs(q.rate) : <span className="text-xs text-slate-400">No weight</span>}</td>
                <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap"><MarginCell q={q} min={min} /></td>
                <td className="py-3 px-3 text-xs"><StatusDot tone={s.tone}>{s.word}</StatusDot></td>
                <td className="py-3 px-5"><QuoteActions q={q} owner={owner} needsApproval={q.needsApproval} lostReasons={lostReasons} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The Sales Manager's working screen and the owner's sales review: quotes to send within 48 hours, follow-ups due,
 * open quotes with rate and margin per ton, the funnel, why deals were won or lost, month by month and the team's week.
 */
export function SalesBoard({ b, owner, lostReasons, link }: { b: SalesBoardData; owner?: boolean; lostReasons: LostReasonItem[]; link: "admin" | "employee" }) {
  const late = b.toQuote.filter((e) => e.late).length;
  const overdue = b.followUps.filter((f) => f.late).length;
  const out = b.open.filter((q) => q.status !== "draft");
  const f = b.funnel;
  const stages = [
    { label: "Enquiries", n: f.received },
    { label: "Quoted", n: f.quoted },
    { label: "Won", n: f.won },
  ];
  const tracker = link === "admin" ? "/x9admin/sales" : "/employee/enquiries";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Quotes to send" value={b.toQuote.length} note={late ? `${late} past 48 hours` : "All within 48 hours"} tone={late ? "bad" : undefined} />
        <StatTile label="Quotes out" value={out.length} note={formatPaise(b.quotesOutValue, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} />
        <StatTile label="Follow-ups overdue" value={overdue} note={`${b.followUps.length - overdue} due today`} tone={overdue ? "warn" : undefined} />
        <StatTile label="Win rate this year" value={b.winRateFy === null ? "None decided" : `${b.winRateFy}%`} note={`${b.wonFy} won of ${b.decidedFy} decided`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={card} aria-labelledby="to-quote">
          <div className={head}>
            <h2 id="to-quote" className="text-lg font-semibold text-slate-900">Send these quotes</h2>
            <Link href={tracker} className={more}>Enquiries <ChevronRight className="w-4 h-4" /></Link>
          </div>
          {b.toQuote.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">Every open enquiry has a quote out.</p>
          ) : (
            <ul>
              {b.toQuote.map((e) => (
                <li key={e.id} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-900 truncate">{e.title}</div>
                    <div className="text-xs text-slate-500">{[e.customer, `Came in ${shortDate(e.created_at)}`].filter(Boolean).join(" · ")}</div>
                  </div>
                  <span className="text-xs shrink-0"><StatusDot tone={e.late ? "bad" : "good"}>{e.late ? "Past 48 hours" : "Within 48 hours"}</StatusDot></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="follow-ups">
          <div className={head}>
            <h2 id="follow-ups" className="text-lg font-semibold text-slate-900">Follow-ups due</h2>
            {link === "employee" && <Link href="/employee/quick-log" className={more}>Log a call or visit <ChevronRight className="w-4 h-4" /></Link>}
          </div>
          {b.followUps.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">Nothing due.</p>
          ) : (
            <ul>
              {b.followUps.map((e) => (
                <li key={e.id} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-900 truncate">{e.title}</div>
                    {e.customer && <div className="text-xs text-slate-500">{e.customer}</div>}
                  </div>
                  <span className="text-xs shrink-0"><StatusDot tone={e.late ? "bad" : "warn"}>{e.late ? `Late since ${shortDate(e.date)}` : "Today"}</StatusDot></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card} aria-labelledby="open-quotes">
        <div className="p-5 pb-3">
          <h2 id="open-quotes" className="text-lg font-semibold text-slate-900">Open quotes</h2>
          <p className="text-sm text-slate-500">
            {b.minMargin ? `Your minimum margin is ${rs(b.minMargin)} per MT` : "No minimum margin set"} · close or mark lost every quote out a week or more
          </p>
        </div>
        {b.open.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-slate-500">No open quotes.</p>
        ) : (
          <QuoteTable quotes={b.open} min={b.minMargin} owner={owner} lostReasons={lostReasons} />
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby="funnel">
          <div>
            <h2 id="funnel" className="text-lg font-semibold text-slate-900">Enquiries this year</h2>
            <p className="text-sm text-slate-500">
              {b.onTimeQuotes.sent ? `${b.onTimeQuotes.onTime} of ${b.onTimeQuotes.sent} quotes went out within 48 hours` : "No quotes sent yet"} · {f.lost} lost
            </p>
          </div>
          <ul className="space-y-3">
            {stages.map((s) => (
              <li key={s.label} className="text-sm">
                <div className="flex justify-between gap-3 mb-1">
                  <span className="text-slate-600">{s.label}</span>
                  <span className="text-slate-900 tabular-nums">{s.n}{f.received && s.label !== "Enquiries" ? ` (${Math.round((s.n / f.received) * 100)}%)` : ""}</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--line)] overflow-hidden" aria-hidden>
                  <div className="h-full rounded-full bg-[var(--series-in)]" style={{ width: `${f.received ? (s.n / f.received) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-4" aria-labelledby="reasons">
          <h2 id="reasons" className="text-lg font-semibold text-slate-900">Why we won and lost this year</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            {([["Won", b.reasons.won], ["Lost", b.reasons.lost]] as const).map(([label, rows]) => (
              <div key={label}>
                <h3 className="text-xs text-slate-500 mb-2">{label}</h3>
                {rows.length === 0 ? (
                  <p className="text-slate-400 text-xs">None yet</p>
                ) : (
                  <ul className="space-y-1.5">
                    {rows.map((r) => (
                      <li key={r.label} className="flex justify-between gap-3">
                        <span className="text-slate-700">{r.label}</span>
                        <span className="text-slate-900 tabular-nums">{r.n}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className={card} aria-labelledby="monthly">
        <h2 id="monthly" className="p-5 pb-3 text-lg font-semibold text-slate-900">Month by month</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-3 px-5 font-normal">Month</th>
                <th className="py-3 px-3 font-normal text-right">Enquiries</th>
                <th className="py-3 px-3 font-normal text-right">Quotes sent</th>
                <th className="py-3 px-3 font-normal text-right">Won</th>
                <th className="py-3 px-3 font-normal text-right">Lost</th>
                <th className="py-3 px-3 font-normal text-right">Win rate</th>
                <th className="py-3 px-3 font-normal text-right">Quoted per MT</th>
                <th className="py-3 px-5 font-normal text-right">Won per MT</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...b.monthly].reverse().map((m) => (
                <tr key={m.month} className="border-t border-[var(--line)]">
                  <td className="py-3 px-5 text-slate-900">{monthLabel(m.month)}</td>
                  <td className="py-3 px-3 text-right">{m.enquiries}</td>
                  <td className="py-3 px-3 text-right">{m.quoted}</td>
                  <td className="py-3 px-3 text-right">{m.won}</td>
                  <td className="py-3 px-3 text-right">{m.lost}</td>
                  <td className="py-3 px-3 text-right">{m.winRate === null ? "–" : `${m.winRate}%`}</td>
                  <td className="py-3 px-3 text-right">{m.quotedRate === null ? "–" : rs(m.quotedRate)}</td>
                  <td className="py-3 px-5 text-right">{m.wonRate === null ? "–" : rs(m.wonRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <TeamWeek b={b} showLink={link === "employee"} />
    </div>
  );
}

/** Calls and visits this week per team member, for the weekly review. */
export function TeamWeek({ b, showLink }: { b: SalesBoardData; showLink?: boolean }) {
  return (
    <section className={card} aria-labelledby="team-week">
      <div className={head}>
        <div>
          <h2 id="team-week" className="text-lg font-semibold text-slate-900">Calls and visits this week</h2>
          <p className="text-sm text-slate-500">{shortDate(b.weekStart)} to {shortDate(b.today)}</p>
        </div>
        {showLink && <Link href="/employee/sales-team" className={more}>Sales team <ChevronRight className="w-4 h-4" /></Link>}
      </div>
      {b.team.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-slate-500">No calls or visits logged this week.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-3 px-5 font-normal">Person</th>
                <th className="py-3 px-3 font-normal text-right">Calls</th>
                <th className="py-3 px-3 font-normal text-right">Visits and meetings</th>
                <th className="py-3 px-5 font-normal text-right">Open leads</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {b.team.map((t) => (
                <tr key={t.key} className="border-t border-[var(--line)]">
                  <td className="py-3 px-5">
                    <div className="text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">{t.role === "field" ? "Field sales" : t.role === "tele" ? "Tele-calling" : "Logged directly"}</div>
                  </td>
                  <td className="py-3 px-3 text-right">{t.calls}</td>
                  <td className="py-3 px-3 text-right">{t.visits}</td>
                  <td className="py-3 px-5 text-right">{t.role ? t.leads : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
