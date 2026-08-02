import { describe, expect, it } from "vitest";

import { buildEffectiveWeek } from "./effective-week";
import {
  getAccessibleClassPalette,
  getContrastRatio,
  getReadableTextColor,
  isHexColor,
  normalizeColor,
  resolveClassColor,
} from "./colors";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

describe("buildEffectiveWeek", () => {
  it("aplica movimiento, cancelación y clase extraordinaria sin mutar el horario base", () => {
    const snapshot = createInitialScheduleSnapshot();
    const original = structuredClone(snapshot.baseClasses);
    const result = buildEffectiveWeek(snapshot, DEMO_WEEK_START);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.classes).toHaveLength(snapshot.baseClasses.length);
    expect(result.value.cancellations).toHaveLength(1);
    expect(result.value.classes.find((item) => item.baseClassId === "clase-01")).toMatchObject({
      status: "moved",
      dayOfWeek: "wednesday",
      timeSlot: { id: "franja-05" },
    });
    expect(result.value.classes.find((item) => item.status === "extra")).toMatchObject({
      dayOfWeek: "friday",
      notes: "Preparación extraordinaria para la muestra tecnológica.",
    });
    expect(snapshot.baseClasses).toEqual(original);
  });

  it("ignora cambios de otra semana", () => {
    const snapshot = createInitialScheduleSnapshot();
    const result = buildEffectiveWeek(snapshot, "2026-07-27" as typeof DEMO_WEEK_START);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.changes).toHaveLength(0);
      expect(result.value.classes).toHaveLength(snapshot.baseClasses.length);
      expect(result.value.cancellations).toHaveLength(0);
    }
  });

  it("filtra por año lectivo", () => {
    const snapshot = createInitialScheduleSnapshot();
    const year = snapshot.academicYears[1].id;
    const result = buildEffectiveWeek(snapshot, DEMO_WEEK_START, year);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.classes).toHaveLength(0);
  });

  it("devuelve NotFound tipado ante una referencia rota", () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.groups = [];
    const result = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
  });

  it.each([
    ["grupo", (snapshot: ReturnType<typeof createInitialScheduleSnapshot>) => { snapshot.groups = []; }],
    ["materia", (snapshot: ReturnType<typeof createInitialScheduleSnapshot>) => { snapshot.subjects = []; }],
    ["institución", (snapshot: ReturnType<typeof createInitialScheduleSnapshot>) => { snapshot.institutions = []; }],
    ["localidad", (snapshot: ReturnType<typeof createInitialScheduleSnapshot>) => { snapshot.locations = []; }],
    ["franja", (snapshot: ReturnType<typeof createInitialScheduleSnapshot>) => { snapshot.timeSlots = []; }],
  ])("detecta referencia rota de %s", (_, mutate) => {
    const snapshot = createInitialScheduleSnapshot();
    mutate(snapshot);
    expect(buildEffectiveWeek(snapshot, DEMO_WEEK_START).ok).toBe(false);
  });

  it("valida referencias rotas al proyectar cancelaciones y extras", () => {
    const cancellationSnapshot = createInitialScheduleSnapshot();
    cancellationSnapshot.baseClasses = cancellationSnapshot.baseClasses.filter(
      (item) => item.id === "clase-11",
    );
    cancellationSnapshot.weeklyChanges = cancellationSnapshot.weeklyChanges.filter(
      (item) => item.type === "cancellation",
    );
    cancellationSnapshot.groups = [];
    expect(buildEffectiveWeek(cancellationSnapshot, DEMO_WEEK_START).ok).toBe(false);

    const extraSnapshot = createInitialScheduleSnapshot();
    extraSnapshot.baseClasses = [];
    extraSnapshot.weeklyChanges = extraSnapshot.weeklyChanges.filter(
      (item) => item.type === "extra",
    );
    extraSnapshot.timeSlots = [];
    expect(buildEffectiveWeek(extraSnapshot, DEMO_WEEK_START).ok).toBe(false);
  });

  it("la configuración específica de clase prevalece en la proyección", () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.baseClasses[1].color = "#000000";
    const result = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.classes.find((item) => item.baseClassId === "clase-02")?.color).toBe("#000000");
      expect(result.value.classes.find((item) => item.baseClassId === "clase-02")?.textColor).toBe("#FFFFFF");
    }
  });

  it("proyecta el intervalo exacto y conserva el fallback de la franja", () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses[0] = {
      ...snapshot.baseClasses[0],
      startTime: "07:25" as typeof snapshot.timeSlots[0]["startTime"],
      endTime: "08:05" as typeof snapshot.timeSlots[0]["endTime"],
    };
    const result = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.classes.find((item) => item.baseClassId === "clase-01")).toMatchObject({
      startTime: "07:25",
      endTime: "08:05",
    });
    expect(result.value.classes.find((item) => item.baseClassId === "clase-02")).toMatchObject({
      startTime: snapshot.timeSlots[1].startTime,
      endTime: snapshot.timeSlots[1].endTime,
    });
  });
});

describe("colores de clase", () => {
  it("normaliza hexadecimal y rechaza valores inválidos", () => {
    expect(isHexColor("#aabbcc")).toBe(true);
    expect(normalizeColor(" #aabbcc ")).toBe("#AABBCC");
    expect(normalizeColor("red")).toBeUndefined();
    expect(normalizeColor(undefined)).toBeUndefined();
  });

  it("respeta la precedencia y calcula contraste", () => {
    expect(resolveClassColor({
      classColor: "#111111",
      group: { color: "#222222" },
      subject: { color: "#333333" },
      institution: { color: "#444444" },
    })).toBe("#111111");
    expect(resolveClassColor({ group: { color: "#222222" }, subject: { color: "#333333" } })).toBe("#222222");
    expect(resolveClassColor({ subject: { color: "#333333" }, institution: { color: "#444444" } })).toBe("#333333");
    expect(resolveClassColor({ institution: { color: "#444444" } })).toBe("#444444");
    expect(getReadableTextColor("#FFFFFF")).toBe("#16213D");
    expect(getReadableTextColor("invalid")).toBeDefined();
  });

  it.each(["#FFFFFF", "#FFF200", "#FF6B6B", "#315BE8", "#050505"])(
    "genera una superficie legible para el color %s",
    (color) => {
      const palette = getAccessibleClassPalette(color);

      expect(palette.accent).toBe(color);
      expect(getContrastRatio(palette.surface, palette.foreground)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.accent, palette.accentText)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
