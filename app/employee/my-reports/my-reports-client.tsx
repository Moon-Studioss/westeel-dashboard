"use client";

import { useState } from "react";
import Link from "next/link";
import { SiteReportItem } from "@/lib/site-reports/types";
import { DELAY_REASON_LABELS } from "@/lib/projects/types";
import { FileText, Plus, AlertTriangle, Camera, Edit2, Lock, ChevronDown, ChevronUp } from "lucide-react";
import { EmptyState, PageHeader, StatusDot } from "@/components/page-kit";

interface MyReportsClientProps {
  initialReports: SiteReportItem[];
}

export function MyReportsClient({ initialReports }: MyReportsClientProps) {
  const [expandedId, setExpandedId] = useState<string | null>(initialReports[0]?.id || null);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My reports"
        summary={(() => {
          if (initialReports.length === 0) return "No reports submitted yet";
          const corrections = initialReports.filter((r) => r.status === "correction_required").length;
          const waiting = initialReports.filter((r) => r.status === "submitted").length;
          return [`${initialReports.length} submitted`, corrections && `${corrections} need correction`, waiting && `${waiting} waiting for review`].filter(Boolean).join(" · ");
        })()}
        action={
          <Link href="/employee/site-report" className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium">
            <Plus className="w-4 h-4" />
            <span>New report</span>
          </Link>
        }
      />

      <div className="glass-panel rounded-2xl overflow-hidden">
        {initialReports.length === 0 ? (
          <EmptyState
            icon={<FileText />}
            title="No reports submitted yet"
            text="Send today's site report so your project manager can follow progress."
            action={
              <Link href="/employee/site-report" className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium">
                <Plus className="w-4 h-4" />
                <span>Submit today&apos;s report</span>
              </Link>
            }
          />
        ) : (
          initialReports.map((report) => {
            const isExpanded = expandedId === report.id;
            const isReviewed = report.status === "reviewed";
            const isCorrection = report.status === "correction_required";
            const isSubmitted = report.status === "submitted";

            return (
              <div key={report.id} className="border-t border-[var(--line)] first:border-0">
                {/* Header Card Row */}
                <div
                  onClick={() => toggleExpand(report.id)}
                  className="px-5 py-4 cursor-pointer hover:bg-[var(--hover)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">
                      {new Date(report.report_date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-1 mt-0.5">{report.work_completed}</p>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {report.project?.code} {report.project?.name}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {isReviewed && <StatusDot tone="good">Reviewed</StatusDot>}
                    {isCorrection && <StatusDot tone="bad">Needs correction</StatusDot>}
                    {isSubmitted && <StatusDot tone="warn">Waiting for review</StatusDot>}

                    <button type="button" aria-label={isExpanded ? "Hide details" : "Show details"} aria-expanded={isExpanded} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-[var(--line)] space-y-4 text-xs">
                    {/* Reviewer Note Banner if correction required */}
                    {isCorrection && report.review_note && (
                      <div className="p-3 bg-rose-950/40 border border-rose-800/80 rounded-lg text-rose-200 space-y-1">
                        <div className="font-semibold flex items-center gap-1.5 text-rose-300">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Reviewer Feedback (Correction Needed):</span>
                        </div>
                        <p className="text-[11px]">{report.review_note}</p>
                        <div className="pt-2">
                          <Link
                            href={`/employee/site-report?edit=${report.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit &amp; Resubmit Report</span>
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Reviewed badge details */}
                    {isReviewed && (
                      <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 text-[11px] flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            Reviewed by {report.reviewer?.full_name || "Project Manager"} on{" "}
                            {report.reviewed_at ? new Date(report.reviewed_at).toLocaleDateString() : ""}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">Locked</span>
                      </div>
                    )}

                    {/* Detailed Content */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1">
                        <span className="text-slate-500">Workforce Headcount:</span>
                        <div className="font-mono text-slate-200">
                          Westeel Staff: <strong>{report.own_headcount}</strong> • Subcontractor:{" "}
                          <strong>{report.subcontractor_headcount}</strong> (Total:{" "}
                          {report.own_headcount + report.subcontractor_headcount})
                        </div>
                      </div>

                      {report.delay_reason && (
                        <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-800/40 text-rose-300 space-y-1">
                          <span className="text-slate-400">Delay Reason:</span>
                          <div className="font-semibold">
                            {DELAY_REASON_LABELS[report.delay_reason]}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-400">Full Work Description:</span>
                      <p className="text-slate-200 bg-slate-950 p-3 rounded-lg border border-slate-800 whitespace-pre-wrap">
                        {report.work_completed}
                      </p>
                    </div>

                    {report.materials_received && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-400">Materials Received:</span>
                        <p className="text-slate-300">{report.materials_received}</p>
                      </div>
                    )}

                    {/* Photos Gallery */}
                    {report.photos && report.photos.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                          <Camera className="w-3.5 h-3.5 text-amber-400" />
                          <span>Attached Photos ({report.photos.length})</span>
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
    </div>
  );
}
