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
  const limit = format(addDays(parseISO(today), 7), "yyyy-MM-dd");
  return dueDate <= limit ? "due-soon" : "later";
}

/** The project picker only appears once a client has two or more projects. */
export function showProjectPicker(projects: readonly unknown[]): boolean {
  return projects.length >= 2;
}

export function formatDate(date: string): string {
  return format(parseISO(date), "d MMM yyyy");
}
