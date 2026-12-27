import { describe, expect, it } from "vitest";

import { dueState, groupHomeTasks, showProjectPicker, todayISO } from "@/lib/task-rules";

describe("task due dates", () => {
  const today = "2026-12-26";

  it("marks a task due before today as overdue", () => {
    expect(dueState("2026-12-25", today)).toBe("overdue");
  });

  it("marks a task due today or within the next 7 days as due soon", () => {
    expect(dueState("2026-12-26", today)).toBe("due-soon");
    expect(dueState("2027-01-02", today)).toBe("due-soon");
  });

  it("does not flag a task due later than 7 days from now", () => {
    expect(dueState("2027-01-03", today)).toBe("later");
  });

  it("never flags a task without a date", () => {
    expect(dueState(null, today)).toBe("none");
  });
});

describe("home task groups", () => {
  const today = "2026-12-27";
  const task = (id: string, due_date: string | null, status = "open") => ({ id, due_date, status });
  const ids = (list: { id: string }[]) => list.map((t) => t.id);

  it("puts open tasks into Overdue, Due in next 7 days and No date, earliest first", () => {
    const groups = groupHomeTasks(
      [
        task("yesterday", "2026-12-26"),
        task("last-week", "2026-12-20"),
        task("in-7-days", "2027-01-03"),
        task("today", "2026-12-27"),
        task("undated", null),
      ],
      today,
    );
    expect(ids(groups.overdue)).toEqual(["last-week", "yesterday"]);
    expect(ids(groups.dueSoon)).toEqual(["today", "in-7-days"]);
    expect(ids(groups.noDate)).toEqual(["undated"]);
  });

  it("leaves out finished tasks and tasks due later than 7 days", () => {
    const groups = groupHomeTasks(
      [task("done", "2026-12-20", "done"), task("in-8-days", "2027-01-04")],
      today,
    );
    expect(groups).toEqual({ overdue: [], dueSoon: [], noDate: [] });
  });

  it("takes today from the user's local clock, not UTC", () => {
    // 23:30 local time on the 27th stays the 27th, whatever the UTC date is.
    expect(todayISO(new Date(2026, 11, 27, 23, 30))).toBe("2026-12-27");
    expect(todayISO(new Date(2026, 11, 28, 0, 30))).toBe("2026-12-28");
  });
});

describe("project picker", () => {
  it("stays hidden while a client has only its General project", () => {
    expect(showProjectPicker([{ name: "General" }])).toBe(false);
  });

  it("appears once a client has two projects", () => {
    expect(showProjectPicker([{ name: "General" }, { name: "Website" }])).toBe(true);
  });
});
