import { describe, expect, it } from "vitest";
import { baseClassFormSchema, weeklyCancellationFormSchema, weeklyExtraClassFormSchema, weeklyMoveFormSchema } from "./schedule-schemas";

describe("schemas de horario", () => {
  const base = { academicYearId: "year", dayOfWeek: "monday", timeSlotId: "slot", startTime: "08:05", endTime: "09:20", groupId: "group", color: "", notes: "  preparación  " };
  it("acepta y normaliza una clase base", () => expect(baseClassFormSchema.parse(base).notes).toBe("preparación"));
  it("rechaza referencias vacías y días inválidos", () => { expect(baseClassFormSchema.safeParse({ ...base, groupId: "" }).success).toBe(false); expect(baseClassFormSchema.safeParse({ ...base, dayOfWeek: "feriado" }).success).toBe(false); });
  it("valida color opcional", () => { expect(baseClassFormSchema.safeParse({ ...base, color: "#315BE8" }).success).toBe(true); expect(baseClassFormSchema.safeParse({ ...base, color: "azul" }).success).toBe(false); });
  it("acepta movimiento, cancelación y extraordinaria", () => { expect(weeklyMoveFormSchema.safeParse({ dayOfWeek: "friday", timeSlotId: "slot", startTime: "10:10", endTime: "11:35", notes: "" }).success).toBe(true); expect(weeklyCancellationFormSchema.safeParse({ notes: "  aviso  " }).success).toBe(true); expect(weeklyExtraClassFormSchema.safeParse({ ...base, subjectId: "subject", institutionId: "institution" }).success).toBe(true); });
  it("rechaza horas inválidas y rangos sin duración", () => { expect(baseClassFormSchema.safeParse({ ...base, startTime: "8:05" }).success).toBe(false); expect(baseClassFormSchema.safeParse({ ...base, startTime: "09:20" }).success).toBe(false); });
});
