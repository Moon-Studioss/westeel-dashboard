import { connection } from "next/server";
import { Suspense } from "react";
import { getEnquiries } from "@/lib/sales/queries";
import { getSalesTeam } from "@/lib/sales/board";
import { EmployeeQuickLogClient } from "./quick-log-client";
import { PageSkeleton } from "@/components/skeleton";


async function QuickLogContent() {
  await connection();
  const [enquiries, team] = await Promise.all([getEnquiries(), getSalesTeam()]);

  return <EmployeeQuickLogClient enquiries={enquiries} team={team} />;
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
