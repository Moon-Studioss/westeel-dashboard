import { Suspense } from "react";
import { connection } from "next/server";
import { getProjectsList, getProjectStages } from "@/lib/projects/queries";
import { ProjectsClient } from "./projects-client";
import { PageSkeleton } from "@/components/skeleton";

async function ProjectsContent() {
  await connection();
  const [projects, stages] = await Promise.all([
    getProjectsList(),
    getProjectStages(),
  ]);

  return <ProjectsClient initialProjects={projects} stages={stages} />;
}

export default function AdminProjectsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <ProjectsContent />
    </Suspense>
  );
}
