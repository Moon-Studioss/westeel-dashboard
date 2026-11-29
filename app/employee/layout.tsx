import { Suspense } from "react";
import { connection } from "next/server";
import { createEmployeePortalClient as createClient } from "@/lib/supabase/server-employee";
import { employeeLogoutAction as logoutAction } from "@/lib/auth/employee-actions";
import { EmployeeLoginGate } from "./employee-login-gate";
import { AppShell } from "@/components/app-shell";
import { UnderConstruction } from "@/components/under-construction";
import { getSiteFlags } from "@/lib/settings/flags";
import {
  CheckSquare,
  AlertCircle,
  Briefcase,
  Camera,
  FileText,
  PhoneCall,
  Receipt,
  Truck,
  UserCheck,
  LogOut,
  TrendingUp,
  Mail,
  } from "lucide-react";
import { ShellSkeleton } from "@/components/skeleton";

const MODULE_GROUPS = [
  {
    category: "General",
    roles: ["general"],
    items: [
      { label: "My Work", href: "/employee", icon: Briefcase },
      { label: "My Tasks", href: "/employee/tasks", icon: CheckSquare },
      { label: "Raise an Issue", href: "/employee/raise-issue", icon: AlertCircle },
      { label: "Emails", href: "/employee/emails", icon: Mail },
    ],
  },
  {
    category: "Site Engineer",
    roles: ["site_engineer", "director"],
    items: [
      { label: "Daily Site Report", href: "/employee/site-report", icon: Camera },
      { label: "My Submitted Reports", href: "/employee/my-reports", icon: FileText },
      { label: "Project Drawings", href: "/employee/drawings", icon: FileText },
    ],
  },
  {
    category: "Sales Quick-Log",
    roles: ["sales", "director"],
    items: [
      { label: "Quick-Log (Call/Visit)", href: "/employee/quick-log", icon: PhoneCall },
      { label: "My Enquiries", href: "/employee/enquiries", icon: FileText },
      { label: "My Tracker Numbers", href: "/employee/enquiries?tab=tracker", icon: TrendingUp },
    ],
  },
  {
    category: "Accounts",
    roles: ["accounts", "director"],
    items: [
      { label: "Invoices & Receipts", href: "/employee/invoices", icon: Receipt },
      { label: "Bills & Payments", href: "/employee/bills", icon: FileText },
      { label: "Bank Balances", href: "/employee/bank-balances", icon: Receipt },
    ],
  },
  {
    category: "Purchase & PM",
    roles: ["project_manager", "purchase", "director"],
    items: [
      { label: "Vendor Orders", href: "/employee/vendor-orders", icon: Truck },
      { label: "Review Site Reports", href: "/employee/review-reports", icon: UserCheck },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  director: "Director",
  project_manager: "Project Manager",
  sales: "Sales Executive",
  sales_lead: "Sales: Lead Generation",
  sales_field: "Sales: Field Visits",
  accounts: "Accounts & Billing",
  site_engineer: "Site Engineer",
  purchase: "Purchase Officer",
};

async function EmployeeLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  if ((await getSiteFlags()).underConstruction) return <UnderConstruction />;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <EmployeeLoginGate />;
  }

  // Verify active status
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, designation, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return (
      <EmployeeLoginGate initialError="Your employee account is deactivated. Contact the director." />
    );
  }

  // Fetch roles
  const { data: userRoles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  const roles = (userRoles || []).map((r) => r.role as string);

  // Filter visible module groups according to employee roles
  const visibleGroups = MODULE_GROUPS.filter((g) =>
    g.roles.includes("general") || g.roles.some((r) => roles.includes(r))
  );

  const primaryRole = roles[0] || "staff";
  const roleDisplayLabel =
    profile.designation || ROLE_LABELS[primaryRole] || "Operations";

  return (
    <AppShell
      home="/employee"
      nav={visibleGroups.map((g) => ({
        category: g.category,
        items: g.items.map(({ label, href, icon: Icon }) => ({ label, href, icon: <Icon className="w-5 h-5" strokeWidth={1.75} /> })),
      }))}
      actions={
        <>
          <div className="hidden sm:flex items-center gap-2 h-10 pl-1.5 pr-4 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--c-text)]">
            <span className="w-7 h-7 rounded-full bg-[var(--ink)] text-[var(--ink-inv)] flex items-center justify-center">
              {(profile.full_name || roleDisplayLabel).charAt(0).toUpperCase()}
            </span>
            <span>{profile.full_name || roleDisplayLabel}</span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              title="Sign Out of Portal"
              aria-label="Sign Out"
              className="press h-10 flex items-center gap-1.5 px-4 btn-spatial-glass text-xs cursor-pointer text-slate-900"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </form>
        </>
      }
    >
      {children}
    </AppShell>
  );
}

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={<ShellSkeleton />}
    >
      <EmployeeLayoutContent>{children}</EmployeeLayoutContent>
    </Suspense>
  );
}
