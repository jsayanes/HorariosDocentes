import { describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import type { ScheduleGridSettings } from "@/domain/schedule/types";

import {
  fromBaseClassRecord,
  fromTimeSlotRecord,
  fromWeeklyChangeRecord,
  fromAcademicYearRecord, fromInstitutionRecord, fromLocationRecord, fromScheduleGridSettingsRecord, fromStudentGroupRecord, fromSubjectRecord,
  PersistedScheduleDataError,
  toBaseClassRecord,
  toTimeSlotRecord,
  toWeeklyChangeRecord,
  toAcademicYearRecord, toInstitutionRecord, toLocationRecord, toScheduleGridSettingsRecord, toStudentGroupRecord, toSubjectRecord,
} from "./schedule-storage-mappers";

function fixture() {
  return createInitialScheduleSnapshot();
}

function jsonRoundTrip(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

describe("mapeadores de persistencia local", () => {
  it("reconstruye una clase base y una franja tras serializarlas", () => {
    const snapshot = fixture();
    const base = snapshot.baseClasses[0];
    const timeSlot = snapshot.timeSlots[0];

    expect(fromBaseClassRecord(jsonRoundTrip(toBaseClassRecord(base)))).toEqual(base);
    expect(fromTimeSlotRecord(jsonRoundTrip(toTimeSlotRecord(timeSlot)))).toEqual(timeSlot);
  });

  it("conserva intervalos exactos opcionales de clases y cambios", () => {
    const snapshot = fixture();
    const base = { ...snapshot.baseClasses[0], startTime: snapshot.timeSlots[0].startTime, endTime: snapshot.timeSlots[1].endTime };
    const move = snapshot.weeklyChanges.find((item) => item.type === "move");
    if (!move) throw new Error("Fixture sin movimiento.");
    const exactMove = { ...move, targetStartTime: snapshot.timeSlots[4].startTime, targetEndTime: snapshot.timeSlots[5].endTime };
    expect(fromBaseClassRecord(jsonRoundTrip(toBaseClassRecord(base)))).toEqual(base);
    expect(fromWeeklyChangeRecord(jsonRoundTrip(toWeeklyChangeRecord(exactMove)))).toEqual(exactMove);
  });

  it.each(["move", "cancellation", "extra"] as const)("conserva todos los campos del cambio semanal %s", (type) => {
    const change = fixture().weeklyChanges.find((item) => item.type === type);
    if (!change) throw new Error("Fixture sin cambio semanal esperado.");

    const record = toWeeklyChangeRecord(change);
    expect(JSON.stringify(record)).toBeTypeOf("string");
    expect(fromWeeklyChangeRecord(jsonRoundTrip(record))).toEqual(change);
  });

  it("omite opcionales ausentes en lugar de persistir undefined", () => {
    const base = { ...fixture().baseClasses[0], color: undefined, notes: undefined };
    const record = toBaseClassRecord(base);

    expect(record).not.toHaveProperty("color");
    expect(record).not.toHaveProperty("notes");
  });

  it("no comparte referencias mutables entre entidad, record y entidad reconstruida", () => {
    const base = fixture().baseClasses[0];
    const record = toBaseClassRecord(base);
    const restored = fromBaseClassRecord(record);

    record.notes = "Cambio de almacenamiento";
    expect(base.notes).not.toBe("Cambio de almacenamiento");
    restored.notes = "Cambio de entidad";
    expect(record.notes).toBe("Cambio de almacenamiento");
  });

  it("mantiene weekStart calendario durante el round trip JSON", () => {
    const change = fixture().weeklyChanges.find((item) => item.type === "move");
    if (!change) throw new Error("Fixture sin movimiento.");

    const restored = fromWeeklyChangeRecord(jsonRoundTrip(toWeeklyChangeRecord(change)));
    expect(restored.weekStart).toBe(DEMO_WEEK_START);
    expect(restored.weekStart).toBe("2026-07-20");
  });

  it("conserva los cinco catálogos mediante round trip JSON", () => {
    const snapshot = fixture();
    expect(fromAcademicYearRecord(jsonRoundTrip(toAcademicYearRecord(snapshot.academicYears[0])))).toEqual(snapshot.academicYears[0]);
    expect(fromLocationRecord(jsonRoundTrip(toLocationRecord(snapshot.locations[0])))).toEqual(snapshot.locations[0]);
    expect(fromInstitutionRecord(jsonRoundTrip(toInstitutionRecord(snapshot.institutions[0])))).toEqual(snapshot.institutions[0]);
    expect(fromSubjectRecord(jsonRoundTrip(toSubjectRecord(snapshot.subjects[0])))).toEqual(snapshot.subjects[0]);
    expect(fromStudentGroupRecord(jsonRoundTrip(toStudentGroupRecord(snapshot.groups[0])))).toEqual(snapshot.groups[0]);
  });

  it("omite opcionales de institución, materia y grupo", () => {
    const snapshot = fixture();
    const institution = toInstitutionRecord({ ...snapshot.institutions[0], abbreviation: undefined, color: undefined });
    const subject = toSubjectRecord({ ...snapshot.subjects[0], abbreviation: undefined, color: undefined });
    const group = toStudentGroupRecord({ ...snapshot.groups[0], subjectId: undefined, color: undefined });
    for (const record of [institution, subject, group]) expect(JSON.stringify(record)).not.toContain("undefined");
    expect(institution).not.toHaveProperty("abbreviation"); expect(subject).not.toHaveProperty("color"); expect(group).not.toHaveProperty("subjectId");
  });

  it("mantiene inmutables catálogo, records y entidades reconstruidas", () => {
    const institution = fixture().institutions[0];
    const record = toInstitutionRecord(institution);
    record.name = "Persistido";
    expect(institution.name).not.toBe("Persistido");
    const restored = fromInstitutionRecord(record);
    restored.name = "Reconstruido";
    expect(record.name).toBe("Persistido");
  });

  it("conserva la configuración de días y rechaza settings corruptos", () => {
    const settings = { activeDays: ["monday", "saturday", "sunday"] } satisfies ScheduleGridSettings;
    expect(fromScheduleGridSettingsRecord(jsonRoundTrip(toScheduleGridSettingsRecord(settings)))).toEqual(settings);
    expect(() => fromScheduleGridSettingsRecord({ id: "schedule-grid", activeDays: ["monday", "feriado"] })).toThrow(PersistedScheduleDataError);
  });

  it.each([
    ["AcademicYear inválido", () => fromAcademicYearRecord({ id: "", name: "", year: 1.5, active: "sí", createdAt: "invalid", updatedAt: "invalid" })],
    ["Location inválida", () => fromLocationRecord({ id: "", name: "", createdAt: "invalid", updatedAt: "invalid" })],
    ["Institution inválida", () => fromInstitutionRecord({ id: "", name: "", locationId: "", createdAt: "invalid", updatedAt: "invalid" })],
    ["Subject inválida", () => fromSubjectRecord({ id: "", name: "", createdAt: "invalid", updatedAt: "invalid" })],
    ["StudentGroup inválido", () => fromStudentGroupRecord({ id: "", name: "", institutionId: "", active: "sí", createdAt: "invalid", updatedAt: "invalid" })],
  ])("rechaza %s mediante PersistedScheduleDataError", (_label, read) => {
    expect(read).toThrow(PersistedScheduleDataError);
  });

  it.each([
    ["discriminador desconocido", { id: "x", type: "other", weekStart: "2026-07-20" }],
    ["weekStart inválido", { ...toWeeklyChangeRecord(fixture().weeklyChanges[0]), weekStart: "2026-07-21" }],
    ["ID vacío", { ...toBaseClassRecord(fixture().baseClasses[0]), id: "" }],
    ["día desconocido", { ...toBaseClassRecord(fixture().baseClasses[0]), dayOfWeek: "feriado" }],
    ["franja vacía", { ...toBaseClassRecord(fixture().baseClasses[0]), timeSlotId: "" }],
    ["movimiento sin clase base", { ...toWeeklyChangeRecord(fixture().weeklyChanges.find((item) => item.type === "move")!), baseClassId: "" }],
    ["cancelación sin clase base", { ...toWeeklyChangeRecord(fixture().weeklyChanges.find((item) => item.type === "cancellation")!), baseClassId: "" }],
    ["extraordinaria sin grupo", { ...toWeeklyChangeRecord(fixture().weeklyChanges.find((item) => item.type === "extra")!), groupId: "" }],
  ])("rechaza %s", (_label, invalid) => {
    expect(() => fromWeeklyChangeRecord(invalid)).toThrow(PersistedScheduleDataError);
  });

  it("rechaza una franja con hora inválida", () => {
    expect(() => fromTimeSlotRecord({ ...toTimeSlotRecord(fixture().timeSlots[0]), startTime: "25:00" })).toThrow(PersistedScheduleDataError);
  });
});
