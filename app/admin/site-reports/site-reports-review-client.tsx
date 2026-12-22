"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SiteReportItem } from "@/lib/site-reports/types";
import { reviewSiteReportAction } from "@/lib/site-reports/actions";
import { DELAY_REASON_LABELS } from "@/lib/projects/types";
import { ClipboardList, CheckCircle2, Camera, Search, Ban, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs } from "@/components/page-kit";

interface SiteReportsReviewClientProps {
  initialReports: SiteReportItem[];
  projects: Array<{ id: string; code: string; name: string }>;
}

export function SiteReportsReviewClient({
  initialReports,
  projects,
}: SiteReportsReviewClientProps) {
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [expandedId, setExpandedId] = useState<string | null>(initialReports[0]?.id || null);

  // Review Modal state
  const [reviewingReport, setReviewingReport] = useState<SiteReportItem | null>(null);
  const [reviewDecision, setReviewDecision] = useState<"reviewed" | "correction_required">("reviewed");
  const [reviewNote, setReviewNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filter reports
  const filteredReports = initialReports.filter((r) => {
    const matchesSearch =
      r.work_completed.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.project?.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.project?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.submitter?.full_name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesProject = projectFilter === "all" ? true : r.project_id === projectFilter;
    const matchesStatus = statusFilter === "all" ? true : r.status === statusFilter;

    return matchesSearch && matchesProject && matchesStatus;
  });

  const submittedCount = initialReports.filter((r) => r.status === "submitted").length;
  const correctionCount = initialReports.filter((r) => r.status === "correction_required").length;
  const reviewedCount = initialReports.filter((r) => r.status === "reviewed").length;
  const tabs = [
    { key: "all", label: "All", count: initialReports.length },
    { key: "submitted", label: "Waiting for review", count: submittedCount },
    { key: "correction_required", label: "Correction needed", count: correctionCount },
    { key: "reviewed", label: "Reviewed", count: reviewedCount },
  ];
  const filtersOn = searchTerm !== "" || projectFilter !== "all" || statusFilter !== "all";

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewingReport) return;

    setIsSubmitting(true);
    setActionError(null);

    const res = await reviewSiteReportAction(reviewingReport.id, reviewDecision, reviewNote);

    if (res.error) {
      setActionError(res.error);
    } else {
      setReviewingReport(null);
      setReviewNote("");
      router.refresh();
    }
    setIsSubmitting(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily progress"
        summary={
          initialReports.length === 0
            ? "No reports yet"
            : submittedCount
            ? `${submittedCount} waiting for your review${correctionCount ? ` · ${correctionCount} sent back for correction` : ""}`
            : "All reports reviewed"
        }
      />

      {initialReports.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs label="Filter by review" tabs={tabs} value={statusFilter} onChange={setStatusFilter} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <div className="relative flex-1 min-w-48 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <label htmlFor="report-search" className="sr-only">Search reports</label>
              <input
                id="report-search"
                type="search"
                placeholder="Search reports"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
              />
            </div>
            <label htmlFor="report-project" className="sr-only">Project</label>
            <select id="report-project" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer max-w-56">
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        {initialReports.length === 0 ? (
          <EmptyState icon={<ClipboardList />} title="No reports yet" text="Daily reports from site engineers will appear here for your review." />
        ) : filteredReports.length === 0 ? (
          <EmptyState
            title="No reports match these filters"
            action={
              filtersOn && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setProjectFilter("all");
                    setStatusFilter("all");
                  }}
                  className="h-9 px-4 btn-spatial-glass text-xs cursor-pointer"
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          filteredReports.map((report) => {
            const isExpanded = expandedId === report.id;
            const isReviewed = report.status === "reviewed";
            const isCorrection = report.status === "correction_required";
            const isSubmitted = report.status === "submitted";

            return (
              <div key={report.id} className="border-t border-[var(--line)] first:border-0">
                {/* Header Row */}
                <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div onClick={() => setExpandedId(isExpanded ? null : report.id)} className="flex-1 min-w-0 cursor-pointer">
                    <div className="font-medium text-slate-900">
                      {report.project?.code} {report.project?.name}
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-1 mt-0.5">{report.work_completed}</p>
                    <div className="text-xs text-slate-500 mt-1">
                      {new Date(report.report_date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                      {" · "}
                      {report.submitter?.full_name || "Site engineer"}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isReviewed && <StatusDot tone="good">Reviewed</StatusDot>}
                    {isCorrection && <StatusDot tone="bad">Correction needed</StatusDot>}
                    {isSubmitted && <StatusDot tone="warn">Waiting for review</StatusDot>}

                    {/* Review Action Button */}
                    <button
                      onClick={() => {
                        setReviewingReport(report);
                        setReviewDecision(report.status === "reviewed" ? "correction_required" : "reviewed");
                        setReviewNote(report.review_note || "");
                        setActionError(null);
                      }}
                      className={`ml-2 h-8 px-3 text-xs font-medium cursor-pointer ${isSubmitted ? "rounded-full bg-blue-600 text-white" : "btn-spatial-glass"}`}
                    >
                      {isSubmitted ? "Review" : "Re-review"}
                    </button>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : report.id)}
                      aria-label={isExpanded ? "Hide details" : "Show details"}
                      aria-expanded={isExpanded}
                      className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-[var(--line)] space-y-4 text-xs">
                    {report.review_note && (
                      <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800 text-rose-200">
                        <span className="font-semibold text-rose-300">Review Note: </span>
                        {report.review_note}
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-[11px]">
                      {([
                        ["Detailed", report.tons_detailed],
                        ["Fabricated", report.tons_fabricated],
                        ["Erected", report.tons_erected],
                        ["Reworked", report.tons_rework],
                        ["Safety incidents", report.safety_incidents],
                      ] as const).map(([label, value]) => (
                        <div key={label} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                          <span className="text-slate-500 block">{label}</span>
                          <span className={`font-mono font-bold ${label === "Safety incidents" && value ? "text-rose-400" : "text-slate-200"}`}>
                            {Number(value ?? 0)}{label === "Safety incidents" ? "" : " MT"}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="text-slate-500 block">Westeel Staff:</span>
                        <span className="font-mono font-bold text-slate-200">
                          {report.own_headcount} workers
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="text-slate-500 block">Subcontractor:</span>
                        <span className="font-mono font-bold text-slate-200">
                          {report.subcontractor_headcount} workers
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="text-slate-500 block">Total Workforce:</span>
                        <span className="font-mono font-bold text-amber-400">
                          {report.own_headcount + report.subcontractor_headcount} workers
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="text-slate-500 block">Delay Logged:</span>
                        <span
                          className={`font-semibold ${
                            report.delay_reason ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          {report.delay_reason
                            ? DELAY_REASON_LABELS[report.delay_reason]
                            : "None"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-400">Work Description:</span>
                      <p className="text-slate-200 bg-slate-950 p-3 rounded-lg border border-slate-800 whitespace-pre-wrap">
                        {report.work_completed}
                      </p>
                    </div>

                    {report.problems_delays && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-rose-400">Problems / Obstacles:</span>
                        <p className="text-rose-200 bg-rose-950/20 p-3 rounded-lg border border-rose-900/40">
                          {report.problems_delays}
                        </p>
                      </div>
                    )}

                    {/* Attached Photos */}
                    {report.photos && report.photos.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                          <Camera className="w-3.5 h-3.5 text-amber-400" />
                          <span>Photos ({report.photos.length})</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {report.photos.map((p) => (
                            <a
                              key={p.id}
                              href={p.download_url || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg overflow-hidden border border-slate-800 aspect-video bg-slate-950 hover:border-amber-500/50 transition block"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={p.download_url}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* REVIEW REPORT MODAL */}
      {reviewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <h3 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-amber-400" />
                <span>Review Site Report</span>
              </h3>
              <button
                onClick={() => setReviewingReport(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="p-5 space-y-4">
              {actionError && (
                <div className="p-2.5 bg-rose-950/60 border border-rose-800 text-rose-300 rounded-lg text-xs">
                  {actionError}
                </div>
              )}

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between font-semibold text-slate-200">
                  <span>{reviewingReport.project?.code}</span>
                  <span>{reviewingReport.report_date}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Engineer: {reviewingReport.submitter?.full_name}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-2">
                  Review Decision *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
                      reviewDecision === "reviewed"
                        ? "bg-emerald-950/60 border-emerald-500 text-emerald-300 font-bold"
                        : "bg-slate-950 border-slate-800 text-slate-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decision"
                      value="reviewed"
                      checked={reviewDecision === "reviewed"}
                      onChange={() => setReviewDecision("reviewed")}
                      className="sr-only"
                    />
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve (Reviewed)</span>
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
                      reviewDecision === "correction_required"
                        ? "bg-rose-950/60 border-rose-500 text-rose-300 font-bold"
                        : "bg-slate-950 border-slate-800 text-slate-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decision"
                      value="correction_required"
                      checked={reviewDecision === "correction_required"}
                      onChange={() => setReviewDecision("correction_required")}
                      className="sr-only"
                    />
                    <Ban className="w-4 h-4" />
                    <span>Request Correction</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Reviewer Feedback / Notes{" "}
                  {reviewDecision === "correction_required" && (
                    <span className="text-rose-400 font-bold">* (Mandatory for correction)</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  required={reviewDecision === "correction_required"}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    reviewDecision === "reviewed"
                      ? "Optional: Site progress confirmed and verified..."
                      : "Explain what the engineer needs to correct before approval..."
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setReviewingReport(null)}
                  disabled={isSubmitting}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold ${
                    reviewDecision === "reviewed"
                      ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                      : "bg-rose-500 hover:bg-rose-400 text-white"
                  }`}
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    Confirm {reviewDecision === "reviewed" ? "Approval" : "Correction Request"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
