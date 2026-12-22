import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeleton";
import { TargetsContent } from "../targets-content";

export default function DepartmentTargetsPage({ params, searchParams }: { params: Promise<{ dept: string }>; searchParams: Promise<{ date?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TargetsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
