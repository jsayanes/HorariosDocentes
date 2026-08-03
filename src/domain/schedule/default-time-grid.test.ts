import { describe, expect, it } from "vitest";

import { createDefaultTimeGrid } from "./default-time-grid";

describe("createDefaultTimeGrid", () => {
  it("crea la grilla completa desde 07:30 hasta 23:45 en pasos de diez minutos", () => {
    let index = 0;
    const slots = createDefaultTimeGrid(() => `slot-${++index}` as never);

    expect(slots).toHaveLength(98);
    expect(slots[0]).toMatchObject({ startTime: "07:30", endTime: "07:40", order: 0 });
    expect(slots.at(-1)).toMatchObject({ startTime: "23:40", endTime: "23:45", order: 97 });
    expect(slots.every((slot) => slot.active)).toBe(true);
  });
});
