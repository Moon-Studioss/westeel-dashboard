"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TaskItem, TASK_PRIORITIES } from "@/lib/tasks/types";
import { createTaskAction, raiseIssueAction, updateTaskAction, addTaskCommentAction } from "@/lib/tasks/actions";
import { CheckSquare, AlertTriangle, Plus, Search, MessageSquare, X, Loader2, Send, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";

interface TasksClientProps {
  initialTasks: TaskItem[];
  projects: Array<{ id: string; code: string; name: string }>;
  employees: Array<{ id: string; full_name: string; email: string }>;
  title: string;
  /** Pre-selected assignee when opened from a department tab. */
  defaultAssignee?: string;
}

export function TasksClient({ initialTasks, projects, employees, title, defaultAssignee }: TasksClientProps) {
  const router = useRouter();

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRaiseIssueModalOpen, setIsRaiseIssueModalOpen] = useState(false);
  const [activeTaskDetail, setActiveTaskDetail] = useState<TaskItem | null>(null);

  // Submissions
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Filtering
  const filteredTasks = initialTasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.project?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.project?.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.assignee?.full_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesKind = kindFilter === "all" ? true : t.kind === kindFilter;
    const matchesPriority = priorityFilter === "all" ? true : t.priority === priorityFilter;

    let matchesStatus = true;
    if (statusFilter === "active") {
      matchesStatus = t.status === "open" || t.status === "in_progress";
    } else if (statusFilter === "overdue") {
      matchesStatus = !!t.is_overdue;
    } else if (statusFilter === "blocked") {
      matchesStatus = t.status === "blocked";
    } else if (statusFilter !== "all") {
      matchesStatus = t.status === statusFilter;
    }

    return matchesSearch && matchesKind && matchesPriority && matchesStatus;
  });

  const totalCount = initialTasks.length;
  const blockedCount = initialTasks.filter((t) => t.status === "blocked").length;
  const overdueCount = initialTasks.filter((t) => t.is_overdue).length;
  const issuesCount = initialTasks.filter((t) => t.kind === "issue").length;
  const openCount = initialTasks.filter((t) => t.status === "open" || t.status === "in_progress").length;
  const doneCount = initialTasks.filter((t) => t.status === "done").length;
  const tabs = [
    { key: "all", label: "All", count: totalCount },
    { key: "active", label: "Open", count: openCount },
    { key: "overdue", label: "Overdue", count: overdueCount },
    { key: "blocked", label: "Blocked", count: blockedCount },
    { key: "done", label: "Done", count: doneCount },
  ];
  const filtersOn = searchTerm !== "" || kindFilter !== "all" || statusFilter !== "all" || priorityFilter !== "all";
  const clearFilters = () => {
    setSearchTerm("");
    setKindFilter("all");
    setStatusFilter("all");
    setPriorityFilter("all");
  };
  const openCreate = () => {
    setFormError(null);
    setIsCreateModalOpen(true);
  };
  const summary =
    totalCount === 0
      ? "Nothing assigned yet"
      : [`${openCount} open`, overdueCount && `${overdueCount} overdue`, blockedCount && `${blockedCount} blocked`, issuesCount && `${issuesCount} issues`]
          .filter(Boolean)
          .join(" · ");

  // Open detail modal
  function openTaskDetail(task: TaskItem) {
    setActiveTaskDetail(task);
    setFormError(null);
  }

  // Handle Create Task
  async function handleCreateTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const res = await createTaskAction(null, formData);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsCreateModalOpen(false);
      router.refresh();
    }
    setIsSubmitting(false);
  }

  // Handle Raise Issue
  async function handleRaiseIssue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const res = await raiseIssueAction(null, formData);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsRaiseIssueModalOpen(false);
      router.refresh();
    }
    setIsSubmitting(false);
  }

  // Handle Edit Task (wording / assignee only; status belongs to the employee)
  async function handleEditTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const res = await updateTaskAction(null, new FormData(e.currentTarget));

    if (res.error) {
      setFormError(res.error);
    } else {
      setActiveTaskDetail(null);
      router.refresh();
    }
    setIsSubmitting(false);
  }

  // Handle Add Comment
  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTaskDetail || !commentText.trim()) return;

    setIsSubmittingComment(true);
    const formData = new FormData();
    formData.append("task_id", activeTaskDetail.id);
    formData.append("body", commentText);

    const res = await addTaskCommentAction(null, formData);
    if (!res.error) {
      setCommentText("");
      router.refresh();
    }
    setIsSubmittingComment(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        summary={summary}
        action={
          <>
            <button
              onClick={() => {
                setFormError(null);
                setIsRaiseIssueModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-rose-600 text-white text-sm font-medium cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Raise issue</span>
            </button>
            <button onClick={openCreate} className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>New task</span>
            </button>
          </>
        }
      />

      {totalCount > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs label="Filter by status" tabs={tabs} value={statusFilter} onChange={setStatusFilter} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <div className="relative flex-1 min-w-48 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <label htmlFor="task-search" className="sr-only">Search tasks</label>
              <input
                id="task-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search tasks"
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
              />
            </div>
            <label htmlFor="task-kind" className="sr-only">Kind</label>
            <select id="task-kind" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer">
              <option value="all">Tasks and issues</option>
              <option value="task">Tasks</option>
              <option value="issue">Issues</option>
            </select>
            <label htmlFor="task-priority" className="sr-only">Priority</label>
            <select id="task-priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer">
              <option value="all">Any priority</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        {totalCount === 0 ? (
          <EmptyState
            icon={<CheckSquare />}
            title="No tasks yet"
            text="Assign work to your team and follow it up here."
            action={
              <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
                <Plus className="w-4 h-4" />
                <span>New task</span>
              </button>
            }
          />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No tasks match these filters"
            action={
              filtersOn && (
                <button onClick={clearFilters} className="h-9 px-4 btn-spatial-glass text-xs cursor-pointer">
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr>
                  <th className="py-3 px-5">Task</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="w-10" aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((t) => (
                  <tr key={t.id} onClick={() => openTaskDetail(t)} className="cursor-pointer border-t border-[var(--line)]">
                    <td className="py-4 px-5 max-w-sm">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {t.kind === "issue" && <span className="text-rose-600">Issue · </span>}
                        {t.project ? (
                          <Link href={`/x9admin/projects/${t.project.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                            {t.project.code} {t.project.name}
                          </Link>
                        ) : (
                          "No project"
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                      {t.assignee ? t.assignee.full_name : <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td
                      className={`py-4 px-4 capitalize whitespace-nowrap ${
                        t.priority === "critical" ? "text-rose-600 font-medium" : t.priority === "high" ? "text-amber-600" : "text-slate-500"
                      }`}
                    >
                      {t.priority}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                      {t.due_date ? (
                        <span className={t.is_overdue ? "text-rose-600" : "text-slate-600"}>
                          {shortDate(t.due_date)}
                          {t.is_overdue && " · Overdue"}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      {t.status === "blocked" ? (
                        <>
                          <StatusDot tone="bad">Blocked</StatusDot>
                          {t.blocked_reason && <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[180px]">{t.blocked_reason}</div>}
                        </>
                      ) : t.status === "done" ? (
                        <StatusDot tone="good">Done</StatusDot>
                      ) : t.status === "in_progress" ? (
                        <StatusDot tone="info">In progress</StatusDot>
                      ) : (
                        <StatusDot tone="neutral">Open</StatusDot>
                      )}
                    </td>
                    <td className="py-4 pr-4">
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: CREATE TASK */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-slate-100">Create New Task</h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Task Title *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  placeholder="e.g. Verify anchor bolt torque certificates"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Associated Project (optional)
                </label>
                <select
                  name="project_id"
                  defaultValue=""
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Assignee
                  </label>
                  <select
                    name="assignee_id"
                    defaultValue={defaultAssignee ?? ""}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.full_name} ({e.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    name="priority"
                    defaultValue="medium"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Due Date
                </label>
                <input
                  name="due_date"
                  type="date"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Description / Action Items
                </label>
                <textarea
                  name="description"
                  rows={2}
                  placeholder="Detailed specifications, safety precautions, or required deliverables..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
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
                  <span>Create Task</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RAISE ISSUE */}
      {isRaiseIssueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <h3 className="font-semibold text-sm text-slate-100">Raise Project Issue</h3>
              </div>
              <button
                onClick={() => setIsRaiseIssueModalOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRaiseIssue} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Project *
                </label>
                <select
                  name="project_id"
                  required
                  defaultValue={projects[0]?.id || ""}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}: {p.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Note: Issues automatically route to the Project Manager assigned to this project.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Issue Summary *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  placeholder="e.g. Crane breakdown halting rafter erection"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    name="priority"
                    defaultValue="high"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="critical">CRITICAL (Immediate site stop)</option>
                    <option value="high">HIGH (Schedule impact)</option>
                    <option value="medium">MEDIUM (Quality / minor delay)</option>
                    <option value="low">LOW</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Target Resolution Date
                  </label>
                  <input
                    name="due_date"
                    type="date"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Problem Details &amp; Immediate Site Impact
                </label>
                <textarea
                  name="description"
                  rows={2}
                  placeholder="Describe root cause, parts affected, and what action is required from PM/Director..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRaiseIssueModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Raise &amp; Route to PM</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EDIT TASK + THREAD */}
      {activeTaskDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40 shrink-0">
              <div className="flex items-center gap-2">
                {activeTaskDetail.kind === "issue" ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                ) : (
                  <CheckSquare className="w-4 h-4 text-blue-400" />
                )}
                <h3 className="font-semibold text-sm text-slate-100 truncate max-w-md">
                  {activeTaskDetail.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveTaskDetail(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1 text-xs">
              {formError && (
                <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              {/* Edit form */}
              <form key={activeTaskDetail.id} onSubmit={handleEditTask} className="space-y-4">
                <input type="hidden" name="id" value={activeTaskDetail.id} />
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Title *</label>
                  <input name="title" type="text" required defaultValue={activeTaskDetail.title} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Project</label>
                  <select name="project_id" defaultValue={activeTaskDetail.project?.id ?? ""} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500">
                    <option value="">General (No project)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">Assignee</label>
                    <select name="assignee_id" defaultValue={activeTaskDetail.assignee?.id ?? ""} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500">
                      <option value="">Unassigned</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.full_name} ({e.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">Priority</label>
                    <select name="priority" defaultValue={activeTaskDetail.priority} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500">
                      {TASK_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Due date</label>
                  <input name="due_date" type="date" defaultValue={activeTaskDetail.due_date ?? ""} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Description</label>
                  <textarea name="description" rows={3} defaultValue={activeTaskDetail.description ?? ""} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500" />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTaskDetail(null)}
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
                    <span>Save changes</span>
                  </button>
                </div>
              </form>

              {/* The assignee owns the status: read-only here */}
              <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/40 space-y-1.5 text-slate-300">
                <div>
                  <span className="text-slate-400">Status: </span>
                  <span className="font-medium capitalize">{activeTaskDetail.status.replace("_", " ")}</span>
                </div>
                {activeTaskDetail.blocked_reason && (
                  <div>
                    <span className="text-rose-400">Blocked: </span>
                    {activeTaskDetail.blocked_reason}
                  </div>
                )}
                {activeTaskDetail.resolution_note && (
                  <div>
                    <span className="text-emerald-400">Resolution: </span>
                    {activeTaskDetail.resolution_note}
                  </div>
                )}
              </div>

              {/* Comments Thread */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-1.5 font-semibold text-slate-300">
                  <MessageSquare className="w-4 h-4 text-amber-400" />
                  <span>Discussion Thread &amp; Audit Comments</span>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {(!activeTaskDetail.comments || activeTaskDetail.comments.length === 0) ? (
                    <div className="p-4 text-center text-slate-500 bg-slate-950/30 rounded-lg">
                      No comments yet. Post an update or coordination note below.
                    </div>
                  ) : (
                    activeTaskDetail.comments.map((c) => (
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

                {/* Add Comment Input */}
                <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Type an update or resolution note..."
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
