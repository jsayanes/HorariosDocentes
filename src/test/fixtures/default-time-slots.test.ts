import { describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot } from "./schedule-fixtures";

describe("franjas canónicas", () => {
  it("define quince franjas únicas, cronológicas y distribuidas por turno", () => {
    const slots = createInitialScheduleSnapshot().timeSlots;
    expect(slots).toHaveLength(15);
    expect(new Set(slots.map((slot) => slot.id)).size).toBe(15);
    expect(slots.map((slot) => slot.order)).toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
    expect(slots.filter((slot) => slot.shift === "morning")).toHaveLength(6);
    expect(slots.filter((slot) => slot.shift === "intershift")).toHaveLength(1);
    expect(slots.filter((slot) => slot.shift === "afternoon")).toHaveLength(6);
    expect(slots.filter((slot) => slot.shift === "evening")).toHaveLength(2);
    expect(slots.map((slot) => `${slot.periodLabel} ${slot.startTime}-${slot.endTime}`)).toEqual([
      "1.º 07:20-08:10", "2.º 08:10-08:50", "3.º 08:55-09:40", "4.º 09:45-10:30", "5.º 10:35-11:20", "6.º 11:20-12:05", "0.º 12:10-12:55", "1.º 13:00-13:40", "2.º 13:40-14:20", "3.º 14:25-15:10", "4.º 15:15-16:00", "5.º 16:05-16:50", "6.º 16:55-17:35", "7.º 17:35-18:15", "8.º 18:15-19:00",
    ]);
  });
});
