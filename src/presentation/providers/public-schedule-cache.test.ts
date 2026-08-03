/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

import { isPublicScheduleCache, readPublicScheduleCache } from "./public-schedule-cache";

describe("publicScheduleCache", () => {
  beforeEach(() => window.localStorage.clear());

  it("rechaza la fixture de demostración como horario publicado", () => {
    const value = {
      snapshot: createInitialScheduleSnapshot(),
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    };

    window.localStorage.setItem("planificador-docente.public-schedule.v1", JSON.stringify(value));

    expect(isPublicScheduleCache(value)).toBe(false);
    expect(readPublicScheduleCache()).toBeNull();
  });
});
