"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TaskItem, TaskStatus } from "@/lib/tasks/types";
import { updateTaskStatusAction, addTaskCommentAction } from "@/lib/tasks/actions";
import { CheckSquare, AlertTriangle, MessageSquare, Send, Loader2, X, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, shortDate } from "@/components/page-kit";

interface EmployeeTasksClientProps {
  tasks: TaskItem[];
}

export function EmployeeTasksClient({ tasks }: EmployeeTasksClientProps) {
  const router = useRouter();
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<TaskStatus>("open");
  const [blockedReason, setBlockedReason] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openTask(t: TaskItem) {
    setActiveTask(t);
    setSelectedStatus(t.status);
    setBlockedReason(t.blocked_reason || "");
    setResolutionNote(t.resolution_note || "");
    setError(null);
  }

  async function handleStatusChange() {
    if (!activeTask) return;
    setIsSubmitting(true);
    setError(null);

    const res = await updateTaskStatusAction(
      activeTask.id,
      selectedStatus,
      blockedReason,
      resolutionNote
    );

    if (res.error) {
      setError(res.error);
    } else {
      setActiveTask({
        ...activeTask,
        status: selectedStatus,
        blocked_reason: selectedStatus === "blocked" ? blockedReason : null,
        resolution_note: selectedStatus === "done" ? resolutionNote : null,
      });
      router.refresh();
    }
    setIsSubmitting(false);
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTask || !commentText.trim()) return;

    setIsSubmittingComment(true);
    const formData = new FormData();
    formData.append("task_id", activeTask.id);
    formData.append("body", commentText);

    const res = await addTaskCommentAction(null, formData);
    if (!res.error) {
      setCommentText("");
      router.refresh();
    }
    setIsSubmittingComment(false);
  }

  const openCount = tasks.filter((t) => t.status === "open" || t.status === "in_progress").length;
  const overdueCount = tasks.filter((t) => t.is_overdue).length;
  const blockedCount = tasks.filter((t) => t.status === "blocked").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My tasks"
        summary={
          tasks.length === 0
            ? "Nothing assigned to you"
            : [`${openCount} open`, overdueCount && `${overdueCount} overdue`, blockedCount && `${blockedCount} blocked`].filter(Boolean).join(" · ")
        }
        action={
          <Link href="/employee/raise-issue" className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-rose-600 text-white text-sm font-medium">
            <AlertTriangle className="w-4 h-4" />
            <span>Raise an issue</span>
          </Link>
        }
      />

      <div className="glass-panel rounded-2xl overflow-hidden">
        {tasks.length === 0 ? (
          <EmptyState icon={<CheckSquare />} title="Nothing assigned to you" text="New tasks from your manager will show up here." />
        ) : (
          <ul>
            {tasks.map((t) => (
              <li key={t.id} className="border-t border-[var(--line)] first:border-0">
                <button type="button" onClick={() => openTask(t)} className="w-full text-left flex items-start gap-4 px-5 py-4 hover:bg-[var(--hover)] transition-colors cursor-pointer">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-900">{t.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {[t.kind === "issue" ? "Issue" : null, t.project ? `${t.project.code} ${t.project.name}` : "No project"].filter(Boolean).join(" · ")}
                    </div>
                    {t.description && <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">{t.description}</p>}
                    {t.blocked_reason && <p className="text-sm text-rose-600 mt-1.5">Blocked: {t.blocked_reason}</p>}
                    <div className="text-xs mt-1.5 flex flex-wrap gap-x-3">
                      {t.due_date && (
                        <span className={t.is_overdue ? "text-rose-600" : "text-slate-500"}>
                          Due {shortDate(t.due_date)}
                          {t.is_overdue && " · overdue"}
                        </span>
                      )}
                      <span className={`capitalize ${t.priority === "critical" ? "text-rose-600" : t.priority === "high" ? "text-amber-600" : "text-slate-500"}`}>{t.priority} priority</span>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-3 pt-0.5">
                    {t.status === "blocked" ? (
                      <StatusDot tone="bad">Blocked</StatusDot>
                    ) : t.status === "done" ? (
                      <StatusDot tone="good">Done</StatusDot>
                    ) : t.status === "in_progress" ? (
                      <StatusDot tone="info">In progress</StatusDot>
                    ) : (
                      <StatusDot tone="neutral">Open</StatusDot>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* MODAL: UPDATE STATUS & COMMENTS */}
      {activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40 shrink-0">
              <h3 className="font-semibold text-sm text-slate-100 truncate max-w-md">
                {activeTask.title}
              </h3>
              <button
                onClick={() => setActiveTask(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {error && (
                <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 rounded-lg text-xs">
                  {error}
                </div>
              )}

              {/* Status Selector */}
              <div className="space-y-3 bg-slate-950/60 p-4 rounded-lg border border-slate-800">
                <div className="font-semibold text-slate-200 flex items-center justify-between">
                  <span>My Task Status</span>
                  <span className="text-[10px] font-mono text-slate-400">
                    Blocked tasks trigger immediate alerts
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(["open", "in_progress", "blocked", "done"] as TaskStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStatus(st)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition capitalize cursor-pointer ${
                        selectedStatus === st
                          ? st === "blocked"
                            ? "bg-rose-950/80 border-rose-600 text-rose-300 ring-1 ring-rose-500"
                            : st === "done"
                            ? "bg-emerald-950/80 border-emerald-600 text-emerald-300 ring-1 ring-emerald-500"
                            : "bg-amber-500/20 border-amber-500 text-amber-300 ring-1 ring-amber-500"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {st.replace("_", " ")}
                    </button>
                  ))}
                </div>

                {selectedStatus === "blocked" && (
                  <div className="pt-2 space-y-1">
                    <label className="block text-[11px] font-semibold text-rose-400">
                      Why is this task blocked? * (Required)
                    </label>
                    <textarea
                      value={blockedReason}
                      onChange={(e) => setBlockedReason(e.target.value)}
                      rows={2}
                      placeholder="e.g. Waiting for drawings from client, delivery delayed..."
                      className="w-full px-3 py-2 bg-slate-950 border border-rose-900/60 rounded-lg text-xs text-rose-200 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                {selectedStatus === "done" && (
                  <div className="pt-2 space-y-1">
                    <label className="block text-[11px] font-semibold text-emerald-400">
                      Resolution Note (optional)
                    </label>
                    <textarea
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      rows={2}
                      placeholder="e.g. Completed and verified on site..."
                      className="w-full px-3 py-2 bg-slate-950 border border-emerald-900/60 rounded-lg text-xs text-emerald-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    onClick={handleStatusChange}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Update Status</span>
                  </button>
                </div>
              </div>

              {/* Discussion Thread */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-1.5 font-semibold text-slate-300">
                  <MessageSquare className="w-4 h-4 text-amber-400" />
                  <span>Discussion Thread</span>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {(!activeTask.comments || activeTask.comments.length === 0) ? (
                    <div className="p-4 text-center text-slate-500 bg-slate-950/30 rounded-lg">
                      No comments yet on this task.
                    </div>
                  ) : (
                    activeTask.comments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-amber-300">
                            {c.author?.full_name || "Employee"}
                          </span>
                          <span className="text-slate-500 font-mono text-[10px]">
                            {new Date(c.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                          </span>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Type an update or reply..."
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingComment || !commentText.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingComment ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>Send</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
