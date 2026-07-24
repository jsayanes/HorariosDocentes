import { describe, expect, it } from "vitest";

import { parseLocalTime } from "./local-time";
import { createTimeRange, intervalsOverlap } from "./time-range";
import {
  addWeeksToWeekStart,
  normalizeWeekStart,
  weekStartFromDate,
} from "./week-start";
import { DAYS_OF_WEEK, isDayOfWeek } from "./day-of-week";
import {
  addWeeks,
  getWeekStart,
  getWeekRangeLabel,
  toWeekStart,
} from "../dates";

function range(start: string, end: string) {
  const result = createTimeRange(start, end);
  if (!result.ok) throw result.error;
  return result.value;
}

describe("LocalTime y TimeRange", () => {
  it.each(["00:00", "08:05", "23:59"])("acepta %s", (value) => {
    expect(parseLocalTime(value)).toEqual({ ok: true, value });
  });

  it.each(["8:00", "24:00", "12:60", "", "aa:bb"])("rechaza %s", (value) => {
    const result = parseLocalTime(value);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("VALIDATION_ERROR");
  });

  it("rechaza rangos vacíos o invertidos", () => {
    expect(createTimeRange("10:00", "10:00").ok).toBe(false);
    expect(createTimeRange("11:00", "10:00").ok).toBe(false);
  });

  it("aplica intervalos semiabiertos", () => {
    expect(intervalsOverlap(range("08:00", "10:00"), range("09:00", "11:00"))).toBe(true);
    expect(intervalsOverlap(range("08:00", "10:00"), range("10:00", "11:00"))).toBe(false);
    expect(intervalsOverlap(range("08:00", "12:00"), range("09:00", "10:00"))).toBe(true);
    expect(intervalsOverlap(range("08:00", "10:00"), range("08:00", "10:00"))).toBe(true);
  });
});

describe("WeekStart", () => {
  it("normaliza cualquier día al lunes", () => {
    expect(normalizeWeekStart("2026-07-24")).toEqual({
      ok: true,
      value: "2026-07-20",
    });
    expect(normalizeWeekStart("2026-07-26")).toEqual({
      ok: true,
      value: "2026-07-20",
    });
  });

  it("rechaza fechas inexistentes y permite navegar semanas", () => {
    expect(normalizeWeekStart("2026-02-30").ok).toBe(false);
    const monday = weekStartFromDate(new Date(2026, 6, 24));
    expect(monday).toBe("2026-07-20");
    expect(addWeeksToWeekStart(monday, 1)).toBe("2026-07-27");
  });

  it("expone helpers de fecha deterministas", () => {
    const monday = toWeekStart("2026-07-20");
    expect(getWeekStart(new Date(2026, 6, 24))).toBe(monday);
    expect(getWeekRangeLabel(monday)).toContain("20");
    expect(addWeeks(monday, 1)).toBe("2026-07-27");
  });

  it("rechaza una fecha inválida en helpers estrictos", () => {
    expect(() => toWeekStart("invalid")).toThrow();
  });

  it("valida los siete días canónicos", () => {
    expect(DAYS_OF_WEEK).toHaveLength(7);
    expect(isDayOfWeek("monday")).toBe(true);
    expect(isDayOfWeek("lunes")).toBe(false);
  });
});
