"use client";

import { useState } from "react";
import { DocumentItem } from "@/lib/documents/types";
import { getSignedDocumentUrlAction } from "@/lib/documents/actions";
import { FileText, Download, Search, Loader2 } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";

interface EmployeeDrawingsClientProps {
  initialDrawings: DocumentItem[];
}

export function EmployeeDrawingsClient({ initialDrawings }: EmployeeDrawingsClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = initialDrawings.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.project?.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.project?.name.toLowerCase().includes(searchTerm.toLowerCase());

    let matchesStatus = true;
    if (statusFilter === "approved") {
      matchesStatus = d.review_status === "approved";
    } else if (statusFilter === "pending") {
      matchesStatus = d.review_status === "pending";
    } else if (statusFilter === "superseded") {
      matchesStatus = d.review_status === "superseded";
    }

    return matchesSearch && matchesStatus;
  });

  async function handleDownload(docId: string) {
    setDownloadingId(docId);
    setActionError(null);

    const res = await getSignedDocumentUrlAction(docId);
    if (res.error) {
      setActionError(res.error);
    } else if (res.downloadUrl) {
      window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
    }
    setDownloadingId(null);
  }

  const approvedCount = initialDrawings.filter((d) => d.review_status === "approved").length;
  const pendingCount = initialDrawings.filter((d) => d.review_status === "pending").length;

  const supersededCount = initialDrawings.filter((d) => d.review_status === "superseded").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Drawings"
        summary={
          initialDrawings.length === 0
            ? "No drawings shared yet"
            : `${approvedCount} approved for site${pendingCount ? ` · ${pendingCount} waiting for approval` : ""}`
        }
      />

      {actionError && (
        <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} aria-label="Dismiss" className="text-rose-700 cursor-pointer">
            ×
          </button>
        </div>
      )}

      {initialDrawings.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs
            label="Filter by approval"
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { key: "all", label: "All", count: initialDrawings.length },
              { key: "approved", label: "Approved", count: approvedCount },
              { key: "pending", label: "Waiting", count: pendingCount },
              { key: "superseded", label: "Superseded", count: supersededCount },
            ]}
          />
          <div className="relative lg:ml-auto w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <label htmlFor="drawing-search" className="sr-only">Search drawings</label>
            <input
              id="drawing-search"
              type="search"
              placeholder="Search drawings"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
            />
          </div>
        </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        {initialDrawings.length === 0 ? (
          <EmptyState icon={<FileText />} title="No drawings shared yet" text="Approved drawings for your projects will appear here." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No drawings match these filters" />
        ) : (
          <ul>
            {filtered.map((doc) => {
              const isApproved = doc.review_status === "approved";
              return (
                <li key={doc.id} className="border-t border-[var(--line)] first:border-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-900">{doc.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {[`Rev ${doc.version_no}`, doc.project && `${doc.project.code} ${doc.project.name}`, `${(doc.size_bytes / 1024 / 1024).toFixed(1)} MB`, shortDate(doc.created_at)]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    <div className="mt-1.5">
                      {isApproved && <StatusDot tone="good">Approved for site</StatusDot>}
                      {doc.review_status === "pending" && (
                        <StatusDot tone="warn">
                          Waiting for approval · {doc.drawing_age_days ?? 0} {doc.drawing_age_days === 1 ? "day" : "days"}
                        </StatusDot>
                      )}
                      {doc.review_status === "superseded" && (
                        <StatusDot tone="bad">
                          <span className="text-rose-700">Superseded by a newer revision — do not erect</span>
                        </StatusDot>
                      )}
                      {doc.review_status === "rejected" && (
                        <StatusDot tone="bad">Rejected{doc.review_note ? `: ${doc.review_note}` : ""}</StatusDot>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDownload(doc.id)}
                    disabled={downloadingId === doc.id}
                    className={`shrink-0 inline-flex items-center justify-center gap-2 h-9 px-4 text-sm cursor-pointer disabled:opacity-50 ${
                      isApproved ? "rounded-full bg-blue-600 text-white font-medium" : "btn-spatial-glass"
                    }`}
                  >
                    {downloadingId === doc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>Download</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
