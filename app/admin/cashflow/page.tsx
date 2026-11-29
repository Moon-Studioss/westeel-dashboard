import { Suspense } from "react";
import { connection } from "next/server";
import { getCashFlowWorkspaceData } from "@/lib/cashflow/queries";
import { CashflowClient } from "./cashflow-client";
import { PageSkeleton } from "@/components/skeleton";

async function CashFlowContent() {
  await connection();
  const data = await getCashFlowWorkspaceData();

  return <CashflowClient data={data} />;
}

export default function AdminCashFlowPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <CashFlowContent />
    </Suspense>
  );
}
