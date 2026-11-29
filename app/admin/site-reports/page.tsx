import { Suspense } from "react";
import { connection } from "next/server";
import { getSiteReportsList } from "@/lib/site-reports/queries";
import { getProjectsList } from "@/lib/projects/queries";
import { SiteReportsReviewClient } from "./site-reports-review-client";
import { PageSkeleton } from "@/components/skeleton";

async function SiteReportsReviewContent() {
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

export default function AdminSiteReportsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <SiteReportsReviewContent />
    </Suspense>
  );
}
