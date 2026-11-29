import { connection } from "next/server";
import { Suspense } from "react";
import { getEnquiries } from "@/lib/sales/queries";
import { EmployeeQuickLogClient } from "./quick-log-client";
import { PageSkeleton } from "@/components/skeleton";


async function QuickLogContent() {
  await connection();
  const enquiries = await getEnquiries();

  return <EmployeeQuickLogClient enquiries={enquiries} />;
}

export default function EmployeeQuickLogPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <QuickLogContent />
    </Suspense>
  );
}
