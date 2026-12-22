import { connection } from "next/server";
import { Suspense } from "react";
import { getPayablesOverviewData, getExportBillsData } from "@/lib/costs/queries";
import { PayablesClient } from "@/app/admin/payables/payables-client";
import { PageSkeleton } from "@/components/skeleton";
import { getMoneyEntryOptions, getPaymentApprovals } from "@/lib/accounts/queries";
import { getAccountLimits } from "@/lib/settings/flags";
import { MoneyEntry } from "@/components/money-entry";

async function EmployeeBillsContent() {
  await connection();
  const [payablesData, exportData, options, approvals, limits] = await Promise.all([
    getPayablesOverviewData(),
    getExportBillsData(),
    getMoneyEntryOptions(),
    getPaymentApprovals(),
    getAccountLimits(),
  ]);

  return (
    <div>
      <PayablesClient
        overviewData={payablesData}
        exportData={exportData}
        isDirector={false}
        isAccounts={true}
        actions={<MoneyEntry {...options} />}
        paymentLimitPaise={limits.paymentLimit ? limits.paymentLimit * 100 : null}
        approvals={approvals.map((a) => ({ bill_id: a.bill_id, status: a.status, amount: Number(a.amount) }))}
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
