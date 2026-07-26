import type { ScheduleSnapshot } from "@/domain/schedule/types";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

export type DevelopmentScheduleFixture = "empty-base" | "empty-week" | "empty-overrides";

function isDevelopmentFixture(value: string | null): value is DevelopmentScheduleFixture {
  return value === "empty-base" || value === "empty-week" || value === "empty-overrides";
}

export function createScheduleSnapshotForDevelopmentFixture(
  environment: string,
  search: string,
): ScheduleSnapshot {
  const snapshot = createInitialScheduleSnapshot();
  if (environment !== "development") return snapshot;

  const fixture = new URLSearchParams(search).get("fixture");
  if (!isDevelopmentFixture(fixture)) return snapshot;

  if (fixture === "empty-overrides") {
    snapshot.weeklyChanges = [];
    return snapshot;
  }

  snapshot.baseClasses = [];
  snapshot.weeklyChanges = [];
  return snapshot;
}
