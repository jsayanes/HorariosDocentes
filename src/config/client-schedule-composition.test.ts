import "fake-indexeddb/auto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";

import { createClientScheduleComposition } from "./client-schedule-composition";

const databases = new Set<ScheduleDatabase>();

afterEach(async () => {
  await Promise.all([...databases].map(async (database) => {
    database.close();
    await database.delete();
  }));
  databases.clear();
  vi.unstubAllGlobals();
});

describe("createClientScheduleComposition", () => {
  it("crea una composición única y siembra sólo después de proteger la base", async () => {
    vi.stubGlobal("window", { location: { search: "" } });
    const databaseName = "client-schedule-composition";
    const seed = createInitialScheduleSnapshot();
    const first = await createClientScheduleComposition({ databaseName, seed });
    databases.add(first.database);
    const second = await createClientScheduleComposition({ databaseName, seed });

    expect(second).toBe(first);
    await first.session.createProtection("contraseña de prueba", "contraseña de prueba");
    const repository = await first.activate();
    expect(await repository.getSnapshot()).toMatchObject({
      baseClasses: expect.arrayContaining(seed.baseClasses),
      weeklyChanges: expect.arrayContaining(seed.weeklyChanges),
    });

    await repository.deleteWeekChanges(seed.weeklyChanges[0].weekStart);
    first.database.close();
    const reopened = new ScheduleDatabase(databaseName);
    databases.add(reopened);
    const snapshot = await reopened.encryptedScheduleRecords.toArray();

    expect(snapshot.some((value) => value.recordType === "weekly-change")).toBe(false);
  });
});
