import { Suspense } from "react";
import { connection } from "next/server";
import { getMonthCloses } from "@/lib/accounts/queries";
import { lastMonths } from "@/lib/rules/accounts";
import { getIstDateString } from "@/lib/rules/alerts";
import { PageSkeleton } from "@/components/skeleton";
import { MonthCloseClient } from "./month-close-client";

async function MonthCloseContent({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await connection();
  const today = getIstDateString();
  const { month: asked } = await searchParams;
  // Default: last month, whose GST and TDS fall due this month.
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : lastMonths(today, 2)[0];
  const closes = await getMonthCloses();
  return <MonthCloseClient key={month} month={month} today={today} row={closes.find((c) => c.month === month) ?? null} history={closes} />;
}

export default function MonthClosePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonthCloseContent searchParams={searchParams} />
    </Suspense>
  );
}
