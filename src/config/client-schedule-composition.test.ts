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
  it("crea Dexie una única vez, siembra una base vacía y conserva los cambios", async () => {
    vi.stubGlobal("window", { location: { search: "" } });
    const databaseName = "client-schedule-composition";
    const seed = createInitialScheduleSnapshot();
    const first = await createClientScheduleComposition({ databaseName, seed });
    databases.add(first.database);
    const second = await createClientScheduleComposition({ databaseName, seed });

    expect(second).toBe(first);
    expect(await first.repository.getSnapshot()).toMatchObject({
      baseClasses: expect.arrayContaining(seed.baseClasses),
      weeklyChanges: expect.arrayContaining(seed.weeklyChanges),
    });

    await first.repository.deleteWeekChanges(seed.weeklyChanges[0].weekStart);
    first.database.close();
    const reopened = new ScheduleDatabase(databaseName);
    databases.add(reopened);
    const snapshot = await reopened.weeklyChanges.toArray();

    expect(snapshot).toEqual([]);
  });
});
