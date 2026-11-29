import { Suspense } from "react";
import { connection } from "next/server";
import { getOverviewBlock1Data } from "@/lib/overview/queries";
import { getProjectsList } from "@/lib/projects/queries";
import { AlertsClient } from "./alerts-client";
import { PageSkeleton } from "@/components/skeleton";

async function AlertsPageContent() {
  await connection();
  const [data, projects] = await Promise.all([
    getOverviewBlock1Data(),
    getProjectsList(),
  ]);

  const cleanProjects = projects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
  }));

  return (
    <AlertsClient
      initialAlerts={data.alerts}
      projects={cleanProjects}
    />
  );
}

export default function AdminAlertsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <AlertsPageContent />
    </Suspense>
  );
}
