"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProjectListItem } from "@/lib/projects/queries";
import { ProjectStage } from "@/lib/projects/types";
import { createProjectAction } from "@/lib/projects/actions";
import { Building2, Plus, Search, AlertCircle, ChevronRight, X, Loader2 } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";

interface ProjectsClientProps {
  initialProjects: ProjectListItem[];
  stages: ProjectStage[];
}

export function ProjectsClient({ initialProjects, stages }: ProjectsClientProps) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filter projects
  const filteredProjects = initialProjects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.site_location.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "delayed"
        ? p.is_delayed
        : p.status === statusFilter;

    const matchesStage =
      stageFilter === "all" ? true : p.current_stage?.id === stageFilter;

    return matchesSearch && matchesStatus && matchesStage;
  });

  const delayedCount = initialProjects.filter((p) => p.is_delayed).length;
  const activeCount = initialProjects.filter((p) => p.status === "active").length;
  const countOf = (status: string) => initialProjects.filter((p) => p.status === status).length;
  // Status tabs replace the old stat cards: each count is also a one-click filter.
  const tabs = [
    { key: "all", label: "All", count: initialProjects.length },
    { key: "active", label: "Active", count: activeCount },
    { key: "delayed", label: "Delayed", count: delayedCount },
    { key: "on_hold", label: "On hold", count: countOf("on_hold") },
    { key: "closed", label: "Closed", count: countOf("closed") },
    { key: "cancelled", label: "Cancelled", count: countOf("cancelled") },
  ].filter((t) => t.count > 0 || ["all", "active", "delayed"].includes(t.key));
  const filtersOn = searchTerm !== "" || statusFilter !== "all" || stageFilter !== "all";
  const openCreate = () => {
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  async function handleCreateProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const formData = new FormData(e.currentTarget);
    const result = await createProjectAction(null, formData);

    if (result.error) {
      setFormError(result.error);
      setIsSubmitting(false);
    } else if (result.success && result.projectId) {
      setIsCreateModalOpen(false);
      setIsSubmitting(false);
      router.push(`/x9admin/projects/${result.projectId}`);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        summary={initialProjects.length === 0 ? "No projects yet" : `${activeCount} active${delayedCount ? ` · ${delayedCount} delayed` : ""}`}
        action={
          <button onClick={openCreate} className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>New project</span>
          </button>
        }
      />

      {initialProjects.length > 0 && (
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <StatusTabs label="Filter by status" tabs={tabs} value={statusFilter} onChange={setStatusFilter} />
        <div className="flex gap-2 lg:ml-auto">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <label htmlFor="project-search" className="sr-only">Search projects</label>
            <input
              id="project-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search projects"
              className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
            />
          </div>
          <label htmlFor="project-stage" className="sr-only">Stage</label>
          <select
            id="project-stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="h-10 px-3 rounded-xl text-sm cursor-pointer min-w-0"
          >
            <option value="all">All stages</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.position}. {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        {initialProjects.length === 0 ? (
          <EmptyState
            icon={<Building2 />}
            title="No projects yet"
            text="Create a project to track its stages, milestones and site reports."
            action={
              <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
                <Plus className="w-4 h-4" />
                <span>New project</span>
              </button>
            }
          />
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            title="No projects match these filters"
            action={
              filtersOn && (
              <button
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setStageFilter("all");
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
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Site</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Milestones</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Due</th>
                  <th className="w-10" aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((p) => {
                  const href = `/x9admin/projects/${p.id}`;
                  // Rule R2: progress is "X of Y", never a percentage; the bar only draws that fraction.
                  const done = p.milestones_count ? p.milestones_done / p.milestones_count : 0;
                  const [label, tone] = p.is_delayed
                    ? (["Delayed", "bad"] as const)
                    : p.status === "active"
                    ? (["On track", "good"] as const)
                    : p.status === "on_hold"
                    ? (["On hold", "warn"] as const)
                    : ([p.status === "closed" ? "Closed" : "Cancelled", "neutral"] as const);
                  return (
                    <tr key={p.id} onClick={() => router.push(href)} className="cursor-pointer border-t border-[var(--line)]">
                      <td className="py-4 px-5">
                        <Link href={href} onClick={(e) => e.stopPropagation()} className="font-medium text-slate-900 hover:underline">
                          {p.name}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">{p.code}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 max-w-[200px] truncate">{p.site_location}</td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                        {p.current_stage ? (
                          <>
                            <span className="text-slate-400 tabular-nums mr-1.5">{p.current_stage.position}</span>
                            {p.current_stage.name}
                          </>
                        ) : (
                          <span className="text-slate-400">Not set</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-24 h-1.5 rounded-full bg-[var(--line)]">
                            <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${done * 100}%` }} />
                          </div>
                          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {p.milestones_done} of {p.milestones_count}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusDot tone={tone}>{label}</StatusDot>
                        {p.is_delayed && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {p.delay_reason === "project_overdue" ? "Past due date" : "Milestone overdue"}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                        {shortDate(p.planned_completion_date)}
                      </td>
                      <td className="py-4 pr-4">
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-sm text-slate-100">Create New Project</h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 rounded-lg text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Project Name *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="e.g. Jindal Steel Raw Material Warehouse"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Site Location *
                </label>
                <input
                  name="site_location"
                  type="text"
                  required
                  placeholder="e.g. Angul Industrial Park, Odisha"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Site Contact Person
                  </label>
                  <input
                    name="site_contact_name"
                    type="text"
                    placeholder="e.g. Ramesh Mohapatra"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Site Contact Phone
                  </label>
                  <input
                    name="site_contact_phone"
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Initial Stage
                </label>
                <select
                  name="current_stage_id"
                  defaultValue={stages[0]?.id || ""}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
                >
                  {stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      Stage {s.position}: {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    name="start_date"
                    type="date"
                    required
                    defaultValue={new Date().toISOString().split("T")[0]}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Planned Completion Date *
                  </label>
                  <input
                    name="planned_completion_date"
                    type="date"
                    required
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-steel-tons" className="block text-[11px] font-medium text-slate-300 mb-1">
                  Steel Weight (MT)
                </label>
                <input
                  id="new-steel-tons"
                  name="steel_tons"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder="e.g. 100"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Initial Notes / Site Scope
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Key structural specifications, client requirements, or special erection conditions..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Generate Code & Create</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
