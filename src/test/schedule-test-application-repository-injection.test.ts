import { describe, expect, it } from "vitest";

import { createFailOnceSaveWeeklyChangeRepository } from "@/test/fail-once-save-weekly-change-repository";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";

describe("createScheduleTestApplication con repository inyectado", () => {
  it("atraviesa el adaptador y traduce el fallo de guardado", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const context = createScheduleTestApplication(snapshot, { repository: controlled.repository });
    const baseBefore = await memoryRepository.findBaseClass("clase-01" as never);
    controlled.failNextSave();

    const result = await context.application.moveClassForWeek({
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: "clase-01" as never,
      targetDayOfWeek: "sunday",
      targetTimeSlotId: "franja-01" as never,
      notes: "Fallo inyectado",
    });

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("Se esperaba un error de repository.");
    expect(result.error.code).toBe("REPOSITORY_ERROR");
    expect(await memoryRepository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
    expect(await memoryRepository.findBaseClass("clase-01" as never)).toEqual(baseBefore);
  });
});
