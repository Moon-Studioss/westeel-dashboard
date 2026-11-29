import { connection } from "next/server";
import { Suspense } from "react";
import { getAssignedActiveProjectsForUser } from "@/lib/site-reports/queries";
import { SiteReportForm } from "./site-report-form";
import { PageSkeleton } from "@/components/skeleton";

async function SiteReportPageContent() {
  await connection();
  const projects = await getAssignedActiveProjectsForUser();

  return <SiteReportForm projects={projects} />;
}

export default function EmployeeSiteReportPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <SiteReportPageContent />
    </Suspense>
  );
}
