"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertItem } from "@/lib/rules/alerts";
import { Search, CheckCircle2, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs } from "@/components/page-kit";

interface AlertsClientProps {
  initialAlerts: AlertItem[];
  projects: Array<{ id: string; code: string; name: string }>;
}

export function AlertsClient({ initialAlerts, projects }: AlertsClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const filteredAlerts = initialAlerts.filter((a) => {
    const matchesSearch =
      a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.project_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.assigned_person?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesSeverity = severityFilter === "all" ? true : a.severity === severityFilter;
    const matchesType = typeFilter === "all" ? true : a.type === typeFilter;
    const matchesProject = projectFilter === "all" ? true : a.project_id === projectFilter;

    return matchesSearch && matchesSeverity && matchesType && matchesProject;
  });

  const criticalCount = initialAlerts.filter((a) => a.severity === "critical").length;
  const highCount = initialAlerts.filter((a) => a.severity === "high").length;
  const warningCount = initialAlerts.filter((a) => a.severity === "warning").length;
  const tabs = [
    { key: "all", label: "All", count: initialAlerts.length },
    { key: "critical", label: "Critical", count: criticalCount },
    { key: "high", label: "High", count: highCount },
    { key: "warning", label: "Warning", count: warningCount },
  ];
  const filtersOn = searchTerm !== "" || severityFilter !== "all" || typeFilter !== "all" || projectFilter !== "all";
  const summary =
    initialAlerts.length === 0
      ? "All clear"
      : [criticalCount && `${criticalCount} critical`, highCount && `${highCount} high`, warningCount && `${warningCount} warnings`]
          .filter(Boolean)
          .join(" · ");

  return (
    <div className="space-y-6">
      <PageHeader title="Alerts" summary={summary} />

      {initialAlerts.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs label="Filter by severity" tabs={tabs} value={severityFilter} onChange={setSeverityFilter} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <div className="relative flex-1 min-w-48 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <label htmlFor="alert-search" className="sr-only">Search alerts</label>
              <input
                id="alert-search"
                type="search"
                placeholder="Search alerts"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
              />
            </div>
            <label htmlFor="alert-type" className="sr-only">Type</label>
            <select id="alert-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer">
              <option value="all">All types</option>
              <option value="blocked_task">Blocked tasks</option>
              <option value="overdue_task">Overdue tasks</option>
              <option value="delayed_project">Delayed projects</option>
              <option value="missing_site_report">Missing site reports</option>
              <option value="pending_drawing">Pending drawings</option>
            </select>
            <label htmlFor="alert-project" className="sr-only">Project</label>
            <select id="alert-project" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer max-w-56">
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
        {initialAlerts.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />} title="All clear" text="Nothing needs your attention right now." />
        ) : filteredAlerts.length === 0 ? (
          <EmptyState
            title="No alerts match these filters"
            action={
              filtersOn && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setSeverityFilter("all");
                    setTypeFilter("all");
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
          <ul>
            {filteredAlerts.map((alert) => (
              <li key={alert.id} className="border-t border-[var(--line)] first:border-0">
                <Link href={alert.source_url} className="flex items-start gap-4 px-5 py-4 hover:bg-[var(--hover)] transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-900">{alert.title}</div>
                    <p className="text-sm text-slate-600 mt-0.5">{alert.description}</p>
                    <div className="text-xs text-slate-500 mt-1">
                      {[alert.project_code && `${alert.project_code} ${alert.project_name ?? ""}`.trim(), alert.assigned_person, `${alert.age_days} ${alert.age_days === 1 ? "day" : "days"} old`]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-3 pt-0.5">
                    <StatusDot tone={alert.severity === "critical" ? "bad" : alert.severity === "high" ? "warn" : "neutral"}>
                      <span className="capitalize">{alert.severity}</span>
                    </StatusDot>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
