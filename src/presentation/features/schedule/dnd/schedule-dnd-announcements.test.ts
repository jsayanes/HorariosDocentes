import { describe, expect, it } from "vitest";

import { buildDragCancelAnnouncement, buildDragOverAnnouncement, buildDragStartAnnouncement, buildIgnoredAnnouncement, buildOverlapAnnouncement, buildRepositoryErrorAnnouncement, buildSavingAnnouncement, buildSuccessAnnouncement, buildOutsideAnnouncement, type AnnouncedScheduleClass } from "./schedule-dnd-announcements";

const base = { status: "base", subject: { name: "Matemática" }, group: { name: "1.º BD" }, dayOfWeek: "monday", timeSlot: { startTime: "07:20", endTime: "08:10", shift: "morning", periodLabel: "1.º" } } satisfies AnnouncedScheduleClass;
const extra = { ...base, status: "extra" } satisfies AnnouncedScheduleClass;
const destination = { startTime: "14:25", endTime: "15:10", shift: "afternoon", periodLabel: "3.º" } as const;

describe("anuncios DnD del horario", () => {
  it("describe inicio de base y extraordinaria sin IDs técnicos", () => {
    expect(buildDragStartAnnouncement(base)).toContain("Matemática, grupo 1.º BD, desde lunes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(buildDragStartAnnouncement(extra)).toContain("Matemática");
    expect(buildDragStartAnnouncement(base)).not.toContain("schedule-item:");
  });
  it("describe destino y salida de zona", () => { expect(buildDragOverAnnouncement("tuesday", destination)).toBe("Destino martes, turno tarde, módulo 3.º, de 14:25 a 15:10."); expect(buildOutsideAnnouncement()).toBe("Fuera de una zona válida."); });
  it("describe cancelación y guardado según tipo", () => { expect(buildDragCancelAnnouncement(base)).toContain("permanece en lunes"); expect(buildSavingAnnouncement(base)).toBe("Guardando movimiento de Matemática."); expect(buildSavingAnnouncement(extra)).toBe("Guardando clase extraordinaria de Matemática."); });
  it("describe éxito para movimiento y extraordinaria", () => { expect(buildSuccessAnnouncement(base, "tuesday", destination)).toBe("Matemática se movió correctamente a martes, turno tarde, módulo 3.º, de 14:25 a 15:10."); expect(buildSuccessAnnouncement(extra, "tuesday", destination)).toContain("clase extraordinaria"); });
  it("describe conflicto, repository e ignorados sin detalles técnicos", () => { expect(buildOverlapAnnouncement(base)).toContain("se superpone"); expect(buildRepositoryErrorAnnouncement(base)).not.toContain("saveWeeklyChange"); expect(buildRepositoryErrorAnnouncement(extra)).toContain("clase extraordinaria"); expect(buildIgnoredAnnouncement("same-cell")).toContain("ya se encuentra"); expect(buildIgnoredAnnouncement("invalid-destination")).toContain("Destino no válido"); });
});
