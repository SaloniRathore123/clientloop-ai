import { addDays, format, parseISO } from "date-fns";

export type DueState = "overdue" | "due-soon" | "later" | "none";

/** Today's date in the user's own timezone, as YYYY-MM-DD (the format due dates are stored in). */
export function todayISO(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

/**
 * Overdue: due before today. Due soon: due today or within the next 7 days.
 * A task without a date is never overdue or due soon.
 */
export function dueState(dueDate: string | null, today: string): DueState {
  if (!dueDate) return "none";
  if (dueDate < today) return "overdue";
  return dueDate <= dueSoonLimit(today) ? "due-soon" : "later";
}

/** The last date that still counts as "due in the next 7 days". */
export function dueSoonLimit(today: string): string {
  return format(addDays(parseISO(today), 7), "yyyy-MM-dd");
}

export type HomeGroups<T> = { overdue: T[]; dueSoon: T[]; noDate: T[] };

/**
 * Home shows open tasks only, in three groups: overdue, due today or in the next 7 days,
 * and no date. Dated groups list the earliest date first. Tasks due later are left out.
 */
export function groupHomeTasks<T extends { due_date: string | null; status: string }>(
  tasks: readonly T[],
  today: string,
): HomeGroups<T> {
  const groups: HomeGroups<T> = { overdue: [], dueSoon: [], noDate: [] };
  for (const task of tasks) {
    if (task.status !== "open") continue;
    const state = dueState(task.due_date, today);
    if (state === "overdue") groups.overdue.push(task);
    else if (state === "due-soon") groups.dueSoon.push(task);
    else if (state === "none") groups.noDate.push(task);
  }
  const byDate = (a: T, b: T) => (a.due_date ?? "").localeCompare(b.due_date ?? "");
  groups.overdue.sort(byDate);
  groups.dueSoon.sort(byDate);
  return groups;
}

/** The project picker only appears once a client has two or more projects. */
export function showProjectPicker(projects: readonly unknown[]): boolean {
  return projects.length >= 2;
}

export function formatDate(date: string): string {
  return format(parseISO(date), "d MMM yyyy");
}
