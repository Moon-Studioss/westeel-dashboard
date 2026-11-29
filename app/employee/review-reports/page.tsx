import { connection } from "next/server";
import { Suspense } from "react";
import { getSiteReportsList } from "@/lib/site-reports/queries";
import { getProjectsList } from "@/lib/projects/queries";
import { SiteReportsReviewClient } from "@/app/admin/site-reports/site-reports-review-client";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeReviewReportsContent() {
  await connection();
  const [reports, projects] = await Promise.all([
    getSiteReportsList(),
    getProjectsList(),
  ]);

  const cleanProjects = projects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
  }));

  return (
    <SiteReportsReviewClient
      initialReports={reports}
      projects={cleanProjects}
    />
  );
}

export default function EmployeeReviewReportsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeReviewReportsContent />
    </Suspense>
  );
}
