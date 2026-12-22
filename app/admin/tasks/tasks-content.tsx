import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTasksList } from "@/lib/tasks/queries";
import { getProjectsList, getActiveEmployees } from "@/lib/projects/queries";
import { DEPARTMENTS, ROLE_CHOICES, roleChoiceOf, AppRole, isDepartment } from "@/lib/auth/types";
import { TasksClient } from "./tasks-client";

/** Tasks and issues for everyone, or for one department's login (assigned to them or raised by them). */
export async function TasksContent({ params }: { params?: Promise<{ dept: string }> }) {
  await connection();
  const dept = params ? (await params).dept : undefined;
  if (params && !isDepartment(dept)) notFound();

  const [allTasks, projects, allEmployees] = await Promise.all([getTasksList(), getProjectsList(), getActiveEmployees()]);
  const employees = isDepartment(dept) ? allEmployees.filter((e) => roleChoiceOf(e.roles as AppRole[]) === DEPARTMENTS[dept]) : allEmployees;
  const ids = new Set(employees.map((e) => e.id));
  // shortcut: a department view shows only its current login's tasks; a deactivated login's tasks stay in the all-departments view.
  const tasks = isDepartment(dept) ? allTasks.filter((t) => (t.assignee_id && ids.has(t.assignee_id)) || (t.created_by && ids.has(t.created_by))) : allTasks;
  const label = isDepartment(dept) ? ROLE_CHOICES.find((c) => c.value === DEPARTMENTS[dept])!.label : null;

  return (
    <TasksClient
      initialTasks={tasks}
      projects={projects.map((p) => ({ id: p.id, code: p.code, name: p.name }))}
      employees={employees.map((e) => ({ id: e.id, full_name: e.full_name, email: e.email }))}
      title={label ? `Tasks & issues: ${label}` : "Tasks & issues"}
      defaultAssignee={isDepartment(dept) ? employees[0]?.id : undefined}
    />
  );
}
