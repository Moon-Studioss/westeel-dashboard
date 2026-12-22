import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeleton";
import { TargetsContent } from "./targets-content";

export default function AdminTargetsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TargetsContent searchParams={searchParams} />
    </Suspense>
  );
}
