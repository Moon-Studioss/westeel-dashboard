import { Suspense } from "react";
import { connection } from "next/server";
import { getDailyTargets } from "@/lib/targets/queries";
import { getProductionData } from "@/lib/production/queries";
import { getActiveEmployees } from "@/lib/projects/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { AppRole, roleChoiceOf } from "@/lib/auth/types";
import { PageHeader, StatTile } from "@/components/page-kit";
import { PageSkeleton } from "@/components/skeleton";
import { OverviewToday } from "../overview-today";

/** The Project section's own overview: the Project Manager's targets for today and each running project's tons. */
async function ProjectOverviewContent() {
  await connection();
  const today = getIstDateString();
  const [targets, { rows }, employees] = await Promise.all([getDailyTargets(today), getProductionData(today), getActiveEmployees()]);
  const pm = new Set(employees.filter((e) => !e.roles.includes("director") && roleChoiceOf(e.roles as AppRole[]) === "project_manager").map((e) => e.id));
  const late = rows.filter((r) => r.is_delayed || r.behind.length).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Project overview" />
      <div className="grid grid-cols-2 gap-3 max-w-md">
        <StatTile label="Running projects" value={rows.length} />
        <StatTile label="Behind plan or delayed" value={late} tone={late ? "warn" : undefined} />
      </div>
      <OverviewToday targets={targets.filter((t) => pm.has(t.assigned_to))} active={rows} targetsHref="/x9admin/targets/project" />
    </div>
  );
}

export default function ProjectOverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectOverviewContent />
    </Suspense>
  );
}
