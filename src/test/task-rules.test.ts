import { describe, expect, it } from "vitest";

import { dueState, showProjectPicker } from "@/lib/task-rules";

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

describe("project picker", () => {
  it("stays hidden while a client has only its General project", () => {
    expect(showProjectPicker([{ name: "General" }])).toBe(false);
  });

  it("appears once a client has two projects", () => {
    expect(showProjectPicker([{ name: "General" }, { name: "Website" }])).toBe(true);
  });
});
