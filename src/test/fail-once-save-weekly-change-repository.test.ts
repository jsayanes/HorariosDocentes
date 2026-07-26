import { describe, expect, it } from "vitest";

import { RepositoryError } from "@/domain/shared/errors";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { createFailOnceSaveWeeklyChangeRepository } from "./fail-once-save-weekly-change-repository";

function createMove() {
  const snapshot = createInitialScheduleSnapshot();
  const change = snapshot.weeklyChanges.find((item) => item.type === "move");
  if (!change || change.type !== "move") throw new Error("Falta el movimiento de fixture.");
  return { snapshot, change: { ...change, notes: "Guardado controlado" } };
}

describe("createFailOnceSaveWeeklyChangeRepository", () => {
  it("falla una vez sin mutar al delegado y luego guarda el movimiento", async () => {
    const { snapshot, change } = createMove();
    snapshot.weeklyChanges = [];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const baseBefore = await memoryRepository.listBaseClasses();
    controlled.failNextSave();

    await expect(controlled.repository.saveWeeklyChange(change)).rejects.toMatchObject({
      code: "REPOSITORY_ERROR",
      details: expect.objectContaining({ operation: "saveWeeklyChange", cause: "Controlled saveWeeklyChange failure" }),
    } satisfies Partial<RepositoryError>);
    expect(await memoryRepository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
    expect(await controlled.repository.listBaseClasses()).toEqual(baseBefore);

    await controlled.repository.saveWeeklyChange(change);
    const changes = await memoryRepository.listWeeklyChanges(DEMO_WEEK_START);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject(change);
  });

  it("consume una sola vez configuraciones repetidas de fallo", async () => {
    const { snapshot, change } = createMove();
    snapshot.weeklyChanges = [];
    const controlled = createFailOnceSaveWeeklyChangeRepository(new MemoryScheduleRepository(snapshot));
    controlled.failNextSave();
    controlled.failNextSave();
    await expect(controlled.repository.saveWeeklyChange(change)).rejects.toBeInstanceOf(RepositoryError);
    await controlled.repository.saveWeeklyChange(change);
    expect(await controlled.repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(1);
  });
});
