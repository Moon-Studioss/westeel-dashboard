import { connection } from "next/server";
import { Suspense } from "react";
import { getPayablesOverviewData, getExportBillsData } from "@/lib/costs/queries";
import { PayablesClient } from "@/app/admin/payables/payables-client";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeBillsContent() {
  await connection();
  const [payablesData, exportData] = await Promise.all([
    getPayablesOverviewData(),
    getExportBillsData(),
  ]);

  return (
    <div>
      <PayablesClient
        overviewData={payablesData}
        exportData={exportData}
        isDirector={false}
        isAccounts={true}
      />
    </div>
  );
}

export default function EmployeeBillsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeBillsContent />
    </Suspense>
  );
}
