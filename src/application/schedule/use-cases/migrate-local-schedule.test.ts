import { describe, expect, it } from "vitest";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { migrateLocalSchedule } from "./migrate-local-schedule";

describe("migrateLocalSchedule", () => {
  it("copia todo el horario, los días configurados y verifica la persistencia", async () => {
    const source = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    await source.saveScheduleGridSettings({ activeDays: ["monday", "saturday", "sunday"] });
    const target = new MemoryScheduleRepository({ ...createInitialScheduleSnapshot(), academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [], baseClasses: [], weeklyChanges: [] });

    await expect(migrateLocalSchedule(source, target)).resolves.toEqual({ academicYears: 2, locations: 3, institutions: 4, subjects: 5, groups: 8, timeSlots: 15, baseClasses: 15, weeklyChanges: 3 });
    await expect(target.getSnapshot()).resolves.toEqual(await source.getSnapshot());
    await expect(target.getScheduleGridSettings()).resolves.toEqual({ activeDays: ["monday", "saturday", "sunday"] });
  });
});
