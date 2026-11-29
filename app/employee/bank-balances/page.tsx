import { connection } from "next/server";
import { Suspense } from "react";
import { getCashFlowWorkspaceData } from "@/lib/cashflow/queries";
import { CashflowClient } from "@/app/admin/cashflow/cashflow-client";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeBankBalancesContent() {
  await connection();
  const data = await getCashFlowWorkspaceData();

  return (
    <div>
      <CashflowClient data={data} />
    </div>
  );
}

export default function EmployeeBankBalancesPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeBankBalancesContent />
    </Suspense>
  );
}
