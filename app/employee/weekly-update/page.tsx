import { Suspense } from "react";
import { connection } from "next/server";
import { getProductionData, getWeeklyUpdates } from "@/lib/production/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { addDays, weekStartOf } from "@/lib/rules/projects";
import { PageSkeleton } from "@/components/skeleton";
import { WeeklyUpdateClient } from "./weekly-update-client";

async function WeeklyUpdateContent({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await connection();
  const today = getIstDateString();
  const last = (await searchParams).week === "last";
  const week = last ? addDays(weekStartOf(today), -7) : weekStartOf(today);
  const [{ rows }, updates] = await Promise.all([getProductionData(today), getWeeklyUpdates(week)]);
  return <WeeklyUpdateClient week={week} last={last} rows={rows} updates={updates} />;
}

export default function WeeklyUpdatePage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WeeklyUpdateContent searchParams={searchParams} />
    </Suspense>
  );
}
