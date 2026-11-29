import { connection } from "next/server";
import { Suspense } from "react";
import { getSiteReportsList } from "@/lib/site-reports/queries";
import { MyReportsClient } from "./my-reports-client";
import { PageSkeleton } from "@/components/skeleton";

async function MyReportsPageContent() {
  await connection();
  const reports = await getSiteReportsList();

  return <MyReportsClient initialReports={reports} />;
}

export default function EmployeeMyReportsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <MyReportsPageContent />
    </Suspense>
  );
}
