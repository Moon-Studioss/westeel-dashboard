import { Suspense } from "react";
import { getTasksList } from "@/lib/tasks/queries";
import { EmployeeTasksClient } from "./employee-tasks-client";

import { createEmployeePortalClient } from "@/lib/supabase/server-employee";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeTasksContent() {
  await connection();
  const supabase = await createEmployeePortalClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const tasks = user ? await getTasksList({ assigneeId: user.id }) : [];
  return <EmployeeTasksClient tasks={tasks} />;
}

export default function EmployeeTasksPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeTasksContent />
    </Suspense>
  );
}
