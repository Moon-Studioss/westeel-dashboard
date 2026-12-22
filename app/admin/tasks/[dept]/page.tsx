import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeleton";
import { TasksContent } from "../tasks-content";

export default function DepartmentTasksPage({ params }: { params: Promise<{ dept: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TasksContent params={params} />
    </Suspense>
  );
}
