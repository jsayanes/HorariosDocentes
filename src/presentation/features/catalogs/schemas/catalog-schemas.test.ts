import { describe, expect, it } from "vitest";

import { academicYearSchema, institutionSchema, timeSlotSchema } from "./catalog-schemas";

describe("schemas de catálogos", () => {
  it("normaliza el nombre y transforma el año", () => {
    const result = academicYearSchema.parse({ name: "  2026  ", year: "2026", active: true });
    expect(result).toEqual({ name: "2026", year: 2026, active: true });
  });

  it("rechaza campos requeridos y color inválido", () => {
    expect(institutionSchema.safeParse({ name: " ", abbreviation: "", locationId: "", color: "blue" }).success).toBe(false);
  });

  it("permite un color hexadecimal opcional", () => {
    expect(institutionSchema.safeParse({ name: "Liceo", abbreviation: "", locationId: "loc-1", color: "#315BE8" }).success).toBe(true);
  });

  it("rechaza franjas inválidas y admite horas consecutivas", () => {
    expect(timeSlotSchema.safeParse({ name: "A", startTime: "10:00", endTime: "09:30", order: "0", active: true }).success).toBe(false);
    expect(timeSlotSchema.safeParse({ name: "A", startTime: "09:30", endTime: "10:00", order: "0", active: true }).success).toBe(true);
  });
});
