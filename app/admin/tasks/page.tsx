import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeleton";
import { TasksContent } from "./tasks-content";

export default function AdminTasksPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TasksContent />
    </Suspense>
  );
}
