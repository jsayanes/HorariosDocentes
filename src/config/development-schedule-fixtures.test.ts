import { describe, expect, it } from "vitest";

import { createScheduleSnapshotForDevelopmentFixture } from "./development-schedule-fixtures";

describe("createScheduleSnapshotForDevelopmentFixture", () => {
  it("habilita fixtures vacías únicamente en desarrollo", () => {
    const snapshot = createScheduleSnapshotForDevelopmentFixture("development", "?fixture=empty-week");

    expect(snapshot.baseClasses).toEqual([]);
    expect(snapshot.weeklyChanges).toEqual([]);
  });

  it("permite revisar el panel vacío sin vaciar el horario base", () => {
    const snapshot = createScheduleSnapshotForDevelopmentFixture("development", "?fixture=empty-overrides");

    expect(snapshot.baseClasses).not.toEqual([]);
    expect(snapshot.weeklyChanges).toEqual([]);
  });

  it("ignora el parámetro de fixture fuera de desarrollo", () => {
    const snapshot = createScheduleSnapshotForDevelopmentFixture("production", "?fixture=empty-week");

    expect(snapshot.baseClasses).not.toEqual([]);
    expect(snapshot.weeklyChanges).not.toEqual([]);
  });
});
