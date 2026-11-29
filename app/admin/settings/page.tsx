import { connection } from "next/server";
import { Suspense } from "react";
import { getCostCategories } from "@/lib/costs/queries";
import { getLeadSources, getLostReasons } from "@/lib/sales/queries";
import { SettingsClient } from "./settings-client";
import { getSiteFlags } from "@/lib/settings/flags";
import { createAdminPortalClient } from "@/lib/supabase/server-admin";
import { PageSkeleton } from "@/components/skeleton";


async function SettingsContent() {
  await connection();
  const supabase = await createAdminPortalClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user?.id ?? "").maybeSingle();

  const flags = await getSiteFlags();
  const [categories, leadSources, lostReasons] = await Promise.all([
    getCostCategories(),
    getLeadSources(true),
    getLostReasons(true),
  ]);

  return (
    <SettingsClient
      categories={categories}
      leadSources={leadSources}
      lostReasons={lostReasons}
      isDirector={true}
      flags={flags}
      account={{ fullName: profile?.full_name ?? "", email: user?.email ?? "" }}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <SettingsContent />
    </Suspense>
  );
}
