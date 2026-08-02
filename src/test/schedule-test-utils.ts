import { ScheduleApplication } from "@/application/schedule";
import { brandId } from "@/domain/shared/branded-id";
import type { BaseClassId, ScheduleSnapshot, WeeklyChangeId } from "@/domain/schedule/types";
import { MemoryClock } from "@/infrastructure/memory/memory-clock";
import { MemoryIdGenerator } from "@/infrastructure/memory/memory-id-generator";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import { getWeekStart } from "@/domain/schedule/dates";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

export function createScheduleTestApplication(
  snapshot: ScheduleSnapshot = createInitialScheduleSnapshot(),
  options: { repository?: ScheduleRepository } = {},
) {
  const repository = options.repository ?? new MemoryScheduleRepository(snapshot);
  const clock = new MemoryClock(new Date("2026-07-20T12:00:00.000Z"));
  const application = new ScheduleApplication({
    repository,
    clock,
    baseClassIds: new MemoryIdGenerator<BaseClassId>([
      brandId<BaseClassId>("base-test-01"),
      brandId<BaseClassId>("base-test-02"),
      brandId<BaseClassId>("base-test-03"),
    ]),
    weeklyChangeIds: new MemoryIdGenerator<WeeklyChangeId>([
      brandId<WeeklyChangeId>("weekly-test-01"),
      brandId<WeeklyChangeId>("weekly-test-02"),
      brandId<WeeklyChangeId>("weekly-test-03"),
      brandId<WeeklyChangeId>("weekly-test-04"),
      brandId<WeeklyChangeId>("weekly-test-05"),
    ]),
    catalogIds: new MemoryIdGenerator<string>([
      "catalog-test-01",
      "catalog-test-02",
      "catalog-test-03",
    ]),
    failureSimulator: { failNextRestore: () => {
      if (repository instanceof MemoryScheduleRepository) repository.failNext("restore");
    } },
  });
  return { application, repository, clock };
}

/** Alinea cambios semanales de fixtures con la semana visual del navegador. */
export function alignWeeklyChangesWithCurrentWeek(snapshot: ScheduleSnapshot): ScheduleSnapshot {
  const weekStart = getWeekStart(new Date());
  return {
    ...snapshot,
    weeklyChanges: snapshot.weeklyChanges.map((change) => ({ ...change, weekStart })),
  };
}
