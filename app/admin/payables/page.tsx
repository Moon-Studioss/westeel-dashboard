import { Suspense } from "react";
import { connection } from "next/server";
import { getPayablesOverviewData, getExportBillsData } from "@/lib/costs/queries";
import { PayablesClient } from "./payables-client";
import { PageSkeleton } from "@/components/skeleton";
import { getMoneyEntryOptions } from "@/lib/accounts/queries";
import { MoneyEntry } from "@/components/money-entry";

async function PayablesContent() {
  await connection();
  const [payablesData, exportData, options] = await Promise.all([
    getPayablesOverviewData(),
    getExportBillsData(),
    getMoneyEntryOptions(),
  ]);

  return (
    <PayablesClient
      overviewData={payablesData}
      exportData={exportData}
      isDirector={true}
      actions={<MoneyEntry {...options} />}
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
