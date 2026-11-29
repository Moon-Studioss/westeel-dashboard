import { Suspense } from "react";
import { connection } from "next/server";
import { getPayablesOverviewData, getExportBillsData } from "@/lib/costs/queries";
import { PayablesClient } from "./payables-client";
import { PageSkeleton } from "@/components/skeleton";

async function PayablesContent() {
  await connection();
  const [payablesData, exportData] = await Promise.all([
    getPayablesOverviewData(),
    getExportBillsData(),
  ]);

  return (
    <PayablesClient
      overviewData={payablesData}
      exportData={exportData}
      isDirector={true}
    />
  );
}

export default function AdminPayablesPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <PayablesContent />
    </Suspense>
  );
}
