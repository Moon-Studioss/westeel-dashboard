import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProjectDetail, getProjectStages, getTonsDoneByProject } from "@/lib/projects/queries";
import { getDocumentsList } from "@/lib/documents/queries";
import { getProjectBillingData } from "@/lib/billing/queries";
import { getProjectCostData } from "@/lib/costs/queries";
import { ProjectDetailClient } from "./project-detail-client";
import { PageSkeleton } from "@/components/skeleton";

interface ProjectDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

async function ProjectDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  const [project, stages, tons, documents, billingData, costData] = await Promise.all([
    getProjectDetail(id),
    getProjectStages(),
    getTonsDoneByProject(),
    getDocumentsList({ projectId: id }),
    getProjectBillingData(id),
    getProjectCostData(id),
  ]);

  if (!project) {
    notFound();
  }

  return (
    <ProjectDetailClient
      project={project}
      stages={stages}
      tonsDone={tons[id]}
      initialDocuments={documents}
      initialBillingData={billingData}
      initialCostData={costData}
    />
  );
}

export default function AdminProjectDetailPage({ params }: ProjectDetailPageProps) {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}
