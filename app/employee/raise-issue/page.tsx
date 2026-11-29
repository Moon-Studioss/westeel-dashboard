import { connection } from "next/server";
import { Suspense } from "react";
import { getMyProjectsForIssues } from "@/lib/tasks/queries";
import { RaiseIssueClient } from "./raise-issue-client";
import { PageSkeleton } from "@/components/skeleton";

async function RaiseIssueContent() {
  await connection();
  const projects = await getMyProjectsForIssues();
  return <RaiseIssueClient projects={projects} />;
}

export default function EmployeeRaiseIssuePage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <RaiseIssueContent />
    </Suspense>
  );
}
