import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getDailyTargets } from "@/lib/targets/queries";
import { getActiveEmployees, getProjectsList } from "@/lib/projects/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { DEPARTMENTS, ROLE_CHOICES, roleChoiceOf, AppRole, isDepartment } from "@/lib/auth/types";
import { TargetsClient } from "./targets-client";

/** Daily targets for everyone, or for one department's login when opened from that department's tab. */
export async function TargetsContent({ searchParams, params }: { searchParams: Promise<{ date?: string }>; params?: Promise<{ dept: string }> }) {
  await connection();
  const dept = params ? (await params).dept : undefined;
  if (params && !isDepartment(dept)) notFound();
  const { date: asked } = await searchParams;
  const date = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : getIstDateString();

  const [allTargets, employees] = await Promise.all([getDailyTargets(date), getActiveEmployees()]);
  const people = employees
    .filter((e) => !e.roles.includes("director"))
    .map((e) => ({ id: e.id, name: e.full_name, choice: roleChoiceOf(e.roles as AppRole[]) }))
    .filter((p) => !isDepartment(dept) || p.choice === DEPARTMENTS[dept])
    .map((p) => ({ ...p, job: ROLE_CHOICES.find((c) => c.value === p.choice)?.label ?? "" }));
  // Project Manager targets can name a project, so load the running ones only when that login is on this page.
  const projects = people.some((p) => p.choice === "project_manager")
    ? (await getProjectsList()).filter((p) => p.status === "active").map((p) => p.code)
    : [];
  // shortcut: a department view shows only its current login's targets; a deactivated login's old targets stay in the all-departments view.
  const targets = isDepartment(dept) ? allTargets.filter((t) => people.some((p) => p.id === t.assigned_to)) : allTargets;
  const label = isDepartment(dept) ? ROLE_CHOICES.find((c) => c.value === DEPARTMENTS[dept])!.label : null;

  return (
    <TargetsClient
      key={date}
      date={date}
      today={getIstDateString()}
      targets={targets}
      people={people}
      projects={projects}
      base={isDepartment(dept) ? `/x9admin/targets/${dept}` : "/x9admin/targets"}
      title={label ? `Daily targets: ${label}` : "Daily targets"}
    />
  );
}
