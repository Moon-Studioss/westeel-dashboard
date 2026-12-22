import { logoutAction, skipMfaSetupAction } from "@/lib/auth/actions";
import { MfaEnrollmentBanner } from "./mfa-enrollment-banner";
import {
  LayoutDashboard,
  Building2,
  CheckSquare,
  ClipboardList,
  FileText,
  ShoppingBag,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  IndianRupee,
  TrendingUp,
  Users,
  Settings,
  Target,
  PieChart,
  Factory,
  Gauge,
  HardHat,
} from "lucide-react";

const NAV_ITEMS = [
  {
    category: "Accounts",
    items: [
      { label: "Accounts Overview", href: "/x9admin/accounts", icon: PieChart },
      { label: "Collections", href: "/x9admin/collections", icon: ArrowDownRight },
      { label: "Payables", href: "/x9admin/payables", icon: ArrowUpRight },
      { label: "Cash Flow", href: "/x9admin/cashflow", icon: IndianRupee },
      { label: "Purchase Orders", href: "/x9admin/orders", icon: ShoppingBag },
      { label: "Daily Targets", href: "/x9admin/targets/accounts", icon: Target },
      { label: "Tasks & Issues", href: "/x9admin/tasks/accounts", icon: CheckSquare },
    ],
  },
  {
    category: "Project",
    items: [
      { label: "Project Overview", href: "/x9admin/project-overview", icon: HardHat },
      { label: "Projects", href: "/x9admin/projects", icon: Building2 },
      { label: "Production", href: "/x9admin/production", icon: Factory },
      { label: "Daily Progress", href: "/x9admin/site-reports", icon: ClipboardList },
      { label: "Documents", href: "/x9admin/documents", icon: FileText },
      { label: "Alerts", href: "/x9admin/alerts", icon: AlertTriangle },
      { label: "Daily Targets", href: "/x9admin/targets/project", icon: Target },
      { label: "Tasks & Issues", href: "/x9admin/tasks/project", icon: CheckSquare },
    ],
  },
  {
    category: "Sales",
    items: [
      { label: "Sales Overview", href: "/x9admin/sales-overview", icon: Gauge },
      { label: "Sales Tracker", href: "/x9admin/sales", icon: TrendingUp },
      { label: "Daily Targets", href: "/x9admin/targets/sales", icon: Target },
      { label: "Tasks & Issues", href: "/x9admin/tasks/sales", icon: CheckSquare },
    ],
  },
  {
    category: "System",
    items: [
      { label: "Logins", href: "/x9admin/employees", icon: Users },
      { label: "Settings", href: "/x9admin/settings", icon: Settings },
    ],
  },
];

import { Suspense } from "react";
import { connection } from "next/server";
import { createAdminPortalClient as createClient } from "@/lib/supabase/server-admin";
import { DirectorGate } from "./director-gate";
import { checkDirectorMfaStatus } from "@/lib/auth/actions";
import { getSiteFlags } from "@/lib/settings/flags";
import { AppShell, DockLink } from "@/components/app-shell";
import { ShellSkeleton } from "@/components/skeleton";


async function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    flags,
  ] = await Promise.all([supabase.auth.getUser(), getSiteFlags()]);

  const mfaOff = !!flags.mfaOffUntil;
  let isDirector = false;
  let isAal2Verified = false;
  let mfaEnrolled = false;

  if (user) {
    const [{ data: roles }, { data: aal }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);
    isDirector = (roles || []).some((r) => r.role === "director");

    if (isDirector) {
      // Fresh factors from getUser(): aal.nextLevel reads the cookie's copy and stays "aal2" after a reset.
      const required = (user.factors ?? []).some((f) => f.status === "verified");
      // Not enrolled: let them through to the setup screen below; dashboard stays locked.
      // Developer switch "2FA off": neither the code check nor the setup lock applies.
      mfaEnrolled = required || mfaOff;
      isAal2Verified = !required || aal?.currentLevel === "aal2" || mfaOff;
    }
  }

  if (!user || !isDirector || !isAal2Verified) {
    const hasActiveMfa = await checkDirectorMfaStatus();
    return <DirectorGate hasActiveMfa={hasActiveMfa} />;
  }

  if (!mfaEnrolled) {
    return (
      <div className="min-h-dvh glass-canvas flex flex-col items-center justify-center gap-4 p-4">
        <div className="w-full max-w-xl space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-xl font-bold text-slate-900">Set up two-factor login</h1>
            <p className="text-sm text-slate-700">
              The dashboard stays locked until Google Authenticator is paired.
            </p>
          </div>
          <MfaEnrollmentBanner />
          <form action={logoutAction} className="text-center">
            <button type="submit" className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer">
              Sign Out
            </button>
          </form>
          <form action={skipMfaSetupAction} className="text-center">
            <button type="submit" className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer">
              Skip for 12 hours
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      home="/x9admin"
      pinned={[{ label: "Overview", href: "/x9admin", icon: <LayoutDashboard className="w-5 h-5" strokeWidth={1.75} /> }]}
      nav={NAV_ITEMS.map((g) => ({
        category: g.category,
        items: g.items.map(({ label, href, icon: Icon }) => ({ label, href, icon: <Icon className="w-5 h-5" strokeWidth={1.75} /> })),
      }))}
      dock={
        <>
          <DockLink href="/x9admin" label="Overview" exact><LayoutDashboard className="w-5 h-5" /></DockLink>
          <DockLink href="/x9admin/employees" label="Logins"><Users className="w-5 h-5" /></DockLink>
          <DockLink href="/x9admin/settings" label="Settings"><Settings className="w-5 h-5" /></DockLink>
        </>
      }
      actions={
        <form action={logoutAction}>
          <button
            type="submit"
            className="press h-10 px-4 btn-spatial-glass text-xs cursor-pointer text-slate-900"
          >
            Sign Out
          </button>
        </form>
      }
    >
      {mfaOff && (
        <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">
          Developer mode: Google Authenticator is switched off. Turn it back on in Settings → Developer.
        </div>
      )}
      {!mfaOff && <MfaEnrollmentBanner />}
      {children}
    </AppShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={<ShellSkeleton />}
    >
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
