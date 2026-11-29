"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DocumentItem,
  DOC_CATEGORIES,
} from "@/lib/documents/types";
import {
  uploadDocumentAction,
  reviewDrawingAction,
  getSignedDocumentUrlAction,
} from "@/lib/documents/actions";
import { FileText, Upload, Download, Search, X, Loader2, FileCheck, Check, Ban, Lock } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";

interface DocumentsClientProps {
  initialDocuments: DocumentItem[];
  projects: Array<{ id: string; code: string; name: string }>;
}

export function DocumentsClient({ initialDocuments, projects }: DocumentsClientProps) {
  const router = useRouter();

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [reviewingDoc, setReviewingDoc] = useState<DocumentItem | null>(null);
  const [revisionDoc, setRevisionDoc] = useState<DocumentItem | null>(null);

  // Loading & error states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Review form state
  const [reviewDecision, setReviewDecision] = useState<"approved" | "rejected">("approved");
  const [reviewNote, setReviewNote] = useState("");

  // Filtering
  const filteredDocs = initialDocuments.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.project?.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.project?.name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = categoryFilter === "all" ? true : d.category === categoryFilter;
    const matchesProject = projectFilter === "all" ? true : d.project_id === projectFilter;

    let matchesStatus = true;
    if (statusFilter === "pending") {
      matchesStatus = d.review_status === "pending";
    } else if (statusFilter === "approved") {
      matchesStatus = d.review_status === "approved";
    } else if (statusFilter === "rejected") {
      matchesStatus = d.review_status === "rejected";
    } else if (statusFilter === "superseded") {
      matchesStatus = d.review_status === "superseded";
    }

    return matchesSearch && matchesCategory && matchesProject && matchesStatus;
  });

  const totalCount = initialDocuments.length;
  const pendingDrawingsCount = initialDocuments.filter(
    (d) => d.category === "drawing" && d.review_status === "pending"
  ).length;

  const countReview = (status: string) => initialDocuments.filter((d) => d.review_status === status).length;
  const tabs = [
    { key: "all", label: "All", count: totalCount },
    { key: "pending", label: "Waiting for review", count: countReview("pending") },
    { key: "approved", label: "Approved", count: countReview("approved") },
    { key: "rejected", label: "Rejected", count: countReview("rejected") },
    { key: "superseded", label: "Superseded", count: countReview("superseded") },
  ].filter((t) => t.count > 0 || t.key === "all" || t.key === "pending");
  const filtersOn = searchTerm !== "" || categoryFilter !== "all" || statusFilter !== "all" || projectFilter !== "all";
  const fileSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
  const openUpload = () => {
    setActionError(null);
    setRevisionDoc(null);
    setIsUploadModalOpen(true);
  };

  // Handle Download with Signed URL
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

  // Handle Upload
  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setActionError(null);

    const formData = new FormData(e.currentTarget);
    const res = await uploadDocumentAction(null, formData);

    if (res.error) {
      setActionError(res.error);
    } else {
      setIsUploadModalOpen(false);
      setRevisionDoc(null);
      router.refresh();
    }
    setIsSubmitting(false);
  }

  // Handle Review Drawing
  async function handleReviewDrawing(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewingDoc) return;

    setIsSubmitting(true);
    setActionError(null);

    const res = await reviewDrawingAction(reviewingDoc.id, reviewDecision, reviewNote);

    if (res.error) {
      setActionError(res.error);
    } else {
      setReviewingDoc(null);
      setReviewNote("");
      router.refresh();
    }
    setIsSubmitting(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        summary={
          totalCount === 0
            ? "No files yet"
            : `${totalCount} files${pendingDrawingsCount ? ` · ${pendingDrawingsCount} drawings waiting for your review` : ""}`
        }
        action={
          <button onClick={openUpload} className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Upload</span>
          </button>
        }
      />

      {actionError && (
        <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} aria-label="Dismiss" className="text-rose-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {totalCount > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs label="Filter by review" tabs={tabs} value={statusFilter} onChange={setStatusFilter} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <div className="relative flex-1 min-w-48 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <label htmlFor="doc-search" className="sr-only">Search documents</label>
              <input
                id="doc-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search documents"
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
              />
            </div>
            <label htmlFor="doc-category" className="sr-only">Category</label>
            <select id="doc-category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer capitalize">
              <option value="all">All categories</option>
              {DOC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace("_", " ")}
                </option>
              ))}
            </select>
            <label htmlFor="doc-project" className="sr-only">Project</label>
            <select id="doc-project" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer max-w-56">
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
        {totalCount === 0 ? (
          <EmptyState
            icon={<FileText />}
            title="No files yet"
            text="Upload drawings, contracts and other project files to keep them in one place."
            action={
              <button onClick={openUpload} className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload</span>
              </button>
            }
          />
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            title="No files match these filters"
            action={
              filtersOn && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                    setProjectFilter("all");
                  }}
                  className="h-9 px-4 btn-spatial-glass text-xs cursor-pointer"
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr>
                  <th className="py-3 px-5">Document</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Review</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((d) => {
                  const isRestricted = d.category === "contract" || d.category === "invoice" || d.category === "bill";
                  return (
                    <tr key={d.id} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <div className="font-medium text-slate-900">{d.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 capitalize">
                          {d.category.replace("_", " ")} · Rev {d.version_no}
                          {isRestricted && (
                            <span className="inline-flex items-center gap-1 ml-1.5 normal-case">
                              · <Lock className="w-3 h-3" /> Restricted
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                        {d.project ? (
                          <Link href={`/x9admin/projects/${d.project.id}`} className="hover:underline">
                            {d.project.code}
                          </Link>
                        ) : (
                          <span className="text-slate-400">General</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        {d.category !== "drawing" ? (
                          <span className="text-slate-400">—</span>
                        ) : d.review_status === "pending" ? (
                          <StatusDot tone="warn">
                            Waiting · {d.drawing_age_days} {d.drawing_age_days === 1 ? "day" : "days"}
                          </StatusDot>
                        ) : d.review_status === "approved" ? (
                          <StatusDot tone="good">Approved</StatusDot>
                        ) : d.review_status === "rejected" ? (
                          <StatusDot tone="bad">Rejected</StatusDot>
                        ) : (
                          <StatusDot tone="neutral">Superseded</StatusDot>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="text-slate-600">{d.uploader?.full_name || "Employee"}</div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">{shortDate(d.created_at)}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-500 tabular-nums whitespace-nowrap">{fileSize(d.size_bytes)}</td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          {d.category === "drawing" && d.review_status === "pending" && (
                            <button
                              onClick={() => {
                                setReviewingDoc(d);
                                setReviewDecision("approved");
                                setReviewNote("");
                              }}
                              className="h-8 px-3 rounded-full bg-blue-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Review
                            </button>
                          )}
                          {d.category === "drawing" && d.review_status !== "superseded" && (
                            <button
                              onClick={() => {
                                setRevisionDoc(d);
                                setIsUploadModalOpen(true);
                              }}
                              className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer whitespace-nowrap"
                            >
                              New revision
                            </button>
                          )}
                          <button
                            onClick={() => handleDownload(d.id)}
                            disabled={downloadingId === d.id}
                            aria-label={`Download ${d.title}`}
                            title="Download"
                            className="w-8 h-8 btn-spatial-glass flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            {downloadingId === d.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: UPLOAD DOCUMENT / DRAWING REVISION */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-slate-100">
                  {revisionDoc ? `Upload New Revision for: ${revisionDoc.title}` : "Upload Document"}
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsUploadModalOpen(false);
                  setRevisionDoc(null);
                }}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpload} className="p-5 space-y-4 text-xs">
              {revisionDoc && (
                <div className="p-3 bg-blue-950/40 border border-blue-800 text-blue-300 rounded-lg text-xs space-y-0.5">
                  <div className="font-semibold">Revision control:</div>
                  <div>
                    Uploading this revision will advance version to <strong>Rev {revisionDoc.version_no + 1}</strong> and automatically mark Rev {revisionDoc.version_no} as <strong>superseded</strong>.
                  </div>
                </div>
              )}

              {revisionDoc && (
                <input type="hidden" name="supersedes_id" value={revisionDoc.id} />
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Document Title *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={revisionDoc ? revisionDoc.title : ""}
                  placeholder="e.g. PEB Structural Foundation Layout Rev 0"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    name="category"
                    required
                    defaultValue={revisionDoc ? revisionDoc.category : "drawing"}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace("_", " ").toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Project Link (optional)
                  </label>
                  <select
                    name="project_id"
                    defaultValue={revisionDoc ? revisionDoc.project_id || "" : ""}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">General (No project)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Select File * (PDF, CAD DWG, DXF, Word, Excel, Images up to 25MB)
                </label>
                <input
                  name="file"
                  type="file"
                  required
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-full text-xs text-slate-300 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-amber-400 cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadModalOpen(false);
                    setRevisionDoc(null);
                  }}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Upload &amp; Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REVIEW DRAWING */}
      {reviewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-slate-100">Review Drawing</h3>
              </div>
              <button
                onClick={() => setReviewingDoc(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReviewDrawing} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1">
                <div className="font-medium text-slate-200">{reviewingDoc.title}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  Rev {reviewingDoc.version_no} • {reviewingDoc.project?.code} • Age: {reviewingDoc.drawing_age_days} days
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Review Decision *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setReviewDecision("approved")}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      reviewDecision === "approved"
                        ? "bg-emerald-950/80 border-emerald-500 text-emerald-300 ring-1 ring-emerald-500"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve Drawing</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReviewDecision("rejected")}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      reviewDecision === "rejected"
                        ? "bg-rose-950/80 border-rose-500 text-rose-300 ring-1 ring-rose-500"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Ban className="w-4 h-4" />
                    <span>Reject Drawing</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Review Comments / Quality Notes
                </label>
                <textarea
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  rows={3}
                  placeholder={
                    reviewDecision === "approved"
                      ? "e.g. Approved for fabrication and shop detailing..."
                      : "e.g. Anchor bolt spacing does not match client civil drawing C-102. Resubmission required..."
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setReviewingDoc(null)}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 ${
                    reviewDecision === "approved"
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                      : "bg-rose-600 hover:bg-rose-500 text-white"
                  }`}
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm {reviewDecision === "approved" ? "Approval" : "Rejection"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
