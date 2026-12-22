import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight } from "lucide-react";
import { getIstDateString } from "@/lib/rules/alerts";
import { getOrderBook, getSalesBoard } from "@/lib/sales/board";
import { getLostReasons } from "@/lib/sales/queries";
import { formatPaise } from "@/lib/money";
import { PageHeader, StatTile } from "@/components/page-kit";
import { PageSkeleton } from "@/components/skeleton";
import { QuoteTable, SalesBoard, rs } from "@/components/sales/sales-board";
import { MinMarginForm } from "@/components/sales/quote-actions";

async function SalesOverviewContent() {
  await connection();
  const today = getIstDateString();
  const [b, book, lostReasons] = await Promise.all([getSalesBoard(today), getOrderBook(), getLostReasons()]);
  const waiting = b.open.filter((q) => q.status === "draft" && q.approval_status === "requested");
  const belowMin = b.minMargin !== null && b.marginPerTonFy !== null && b.marginPerTonFy < b.minMargin;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales overview"
        summary={[`${b.open.filter((q) => q.status !== "draft").length} quotes out`, waiting.length && `${waiting.length} waiting for you`].filter(Boolean).join(" · ")}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Order book still to bill" value={formatPaise(book.toBillPaise, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} note={`${book.projects} running ${book.projects === 1 ? "project" : "projects"}`} />
        <StatTile label="Margin per MT won this year" value={b.marginPerTonFy === null ? "Not known" : rs(b.marginPerTonFy)} note={b.minMargin ? `Your minimum ${rs(b.minMargin)}` : "No minimum set"} tone={belowMin ? "bad" : undefined} />
        <StatTile label="Won, to make into projects" value={b.wonToConvert.length} note={b.wonToConvert.length ? rs(b.wonToConvert.reduce((s, q) => s + q.amount, 0)) : "Nothing waiting"} tone={b.wonToConvert.length ? "warn" : undefined} />
        <StatTile label="Quotes waiting for you" value={waiting.length} note="Below your minimum margin" tone={waiting.length ? "warn" : undefined} />
      </div>

      {waiting.length > 0 && (
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="waiting">
          <h2 id="waiting" className="p-5 pb-3 text-lg font-semibold text-slate-900">Quotes waiting for your approval</h2>
          <QuoteTable quotes={waiting} min={b.minMargin} owner lostReasons={lostReasons} />
        </section>
      )}

      {b.wonToConvert.length > 0 && (
        <section className="glass-panel rounded-2xl overflow-hidden" aria-labelledby="to-convert">
          <div className="p-5 pb-3 flex items-baseline justify-between gap-3">
            <h2 id="to-convert" className="text-lg font-semibold text-slate-900">Won, make these into projects</h2>
            <Link href="/x9admin/sales?tab=quotations" className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0">Quotations <ChevronRight className="w-4 h-4" /></Link>
          </div>
          <ul>
            {b.wonToConvert.map((q) => (
              <li key={q.id} className="px-5 py-3 border-t border-[var(--line)] flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="text-slate-900 truncate">{q.title}</div>
                  <div className="text-xs text-slate-500">{[q.quote_number, q.customer].filter(Boolean).join(" · ")}</div>
                </div>
                <span className="tabular-nums text-slate-900 shrink-0">{rs(q.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MinMarginForm value={b.minMargin} />

      <SalesBoard b={b} owner lostReasons={lostReasons} link="admin" />
    </div>
  );
}

export default function SalesOverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SalesOverviewContent />
    </Suspense>
  );
}
