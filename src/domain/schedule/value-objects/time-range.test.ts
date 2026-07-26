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

  it.each([
    ["intervalos idénticos", "08:00", "09:00", "08:00", "09:00", true],
    ["segundo intervalo contenido", "08:00", "12:00", "09:00", "10:00", true],
    ["primer intervalo contenido", "09:00", "10:00", "08:00", "12:00", true],
    ["solapamiento parcial al comienzo", "08:00", "09:30", "09:00", "10:00", true],
    ["solapamiento parcial al final", "09:00", "10:00", "08:00", "09:30", true],
    ["intervalos consecutivos", "08:00", "09:00", "09:00", "10:00", false],
    ["intervalo completamente anterior", "08:00", "09:00", "10:00", "11:00", false],
    ["intervalo completamente posterior", "10:00", "11:00", "08:00", "09:00", false],
    ["duraciones distintas sin solapamiento", "08:00", "08:45", "09:00", "10:30", false],
  ])("evalúa %s con rangos semiabiertos", (_, startA, endA, startB, endB, expected) => {
    const first = range(startA, endA);
    const second = range(startB, endB);

    expect(intervalsOverlap(first, second)).toBe(expected);
    expect(intervalsOverlap(second, first)).toBe(expected);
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
