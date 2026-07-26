import "fake-indexeddb/auto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { LocationId, TimeSlotId, WeeklyChangeId } from "@/domain/schedule/types";
import { scheduleRepositoryContract } from "@/test/contracts/schedule-repository.contract";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

import { DexieScheduleRepository } from "./dexie-schedule-repository";
import { ScheduleDatabase } from "./schedule-database";

let sequence = 0;
const databases = new Set<ScheduleDatabase>();

function createRepository(name = `dexie-schedule-repository-${sequence += 1}`) {
  const database = new ScheduleDatabase(name);
  databases.add(database);
  return { database, repository: new DexieScheduleRepository(database) };
}

async function seededRepository(name?: string) {
  const controlled = createRepository(name);
  await controlled.repository.reset(createInitialScheduleSnapshot());
  return controlled;
}

afterEach(async () => {
  await Promise.all([...databases].map(async (database) => {
    database.close();
    await database.delete();
  }));
  databases.clear();
});

scheduleRepositoryContract({
  name: "DexieScheduleRepository",
  createRepository: async () => (await seededRepository()).repository,
  weekWithChanges: DEMO_WEEK_START,
});

describe("DexieScheduleRepository", () => {
  it("persiste todos los catálogos, clases y cambios mediante DTOs", async () => {
    const { repository } = await seededRepository();
    const snapshot = createInitialScheduleSnapshot();

    const persisted = await repository.getSnapshot();
    expect(persisted).toMatchObject({
      academicYears: expect.arrayContaining(snapshot.academicYears),
      locations: expect.arrayContaining(snapshot.locations),
      institutions: expect.arrayContaining(snapshot.institutions),
      subjects: expect.arrayContaining(snapshot.subjects),
      groups: expect.arrayContaining(snapshot.groups),
      timeSlots: expect.arrayContaining(snapshot.timeSlots),
      baseClasses: expect.arrayContaining(snapshot.baseClasses),
      weeklyChanges: expect.arrayContaining(snapshot.weeklyChanges),
    });
    expect(Object.values(persisted).map((value) => value.length)).toEqual(Object.values(snapshot).map((value) => value.length));
    expect(await repository.listBaseClasses(snapshot.academicYears[0].id)).toEqual(expect.arrayContaining(snapshot.baseClasses));
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual(expect.arrayContaining(snapshot.weeklyChanges));
  });

  it("aplica upsert, búsqueda y borrado a cada tabla del contrato", async () => {
    const { repository } = await seededRepository();
    const snapshot = createInitialScheduleSnapshot();
    const location = { ...snapshot.locations[0], id: brandId<LocationId>("localidad-dexie"), name: "Localidad Dexie" };

    await repository.saveLocation(location);
    await repository.saveLocation({ ...location, name: "Localidad actualizada" });
    expect(await repository.findLocation(location.id)).toEqual({ ...location, name: "Localidad actualizada" });
    await repository.deleteLocation(location.id);
    expect(await repository.findLocation(location.id)).toBeNull();

    await repository.deleteAcademicYear(snapshot.academicYears[1].id);
    await repository.deleteInstitution(snapshot.institutions[3].id);
    await repository.deleteSubject(snapshot.subjects[4].id);
    await repository.deleteGroup(snapshot.groups[7].id);
    await repository.deleteTimeSlot(snapshot.timeSlots[14].id);
    await repository.deleteBaseClass(snapshot.baseClasses[14].id);
    await repository.deleteWeeklyChange(snapshot.weeklyChanges[2].id);

    expect(await repository.findAcademicYear(snapshot.academicYears[1].id)).toBeNull();
    expect(await repository.findInstitution(snapshot.institutions[3].id)).toBeNull();
    expect(await repository.findSubject(snapshot.subjects[4].id)).toBeNull();
    expect(await repository.findGroup(snapshot.groups[7].id)).toBeNull();
    expect(await repository.findTimeSlot(snapshot.timeSlots[14].id)).toBeNull();
    expect(await repository.findBaseClass(snapshot.baseClasses[14].id)).toBeNull();
    expect(await repository.findWeeklyChange(snapshot.weeklyChanges[2].id)).toBeNull();
  });

  it("mantiene una sola modificación no extraordinaria por clase y semana", async () => {
    const { repository } = await seededRepository();
    const snapshot = createInitialScheduleSnapshot();
    const existing = snapshot.weeklyChanges[0];
    if (existing.type !== "move") throw new Error("Fixture inválido");
    const replacement = {
      id: brandId<WeeklyChangeId>("cancelacion-dexie"),
      type: "cancellation" as const,
      weekStart: existing.weekStart,
      baseClassId: existing.baseClassId,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    };

    await repository.saveWeeklyChange(replacement);

    const changes = await repository.listWeeklyChanges(DEMO_WEEK_START);
    expect(changes.filter((change) => change.type !== "extra" && change.baseClassId === replacement.baseClassId)).toEqual([replacement]);
    expect(changes.filter((change) => change.type === "extra")).toHaveLength(1);
  });

  it("guarda la configuración de días y usa lunes a viernes por defecto", async () => {
    const { repository } = createRepository();
    expect(await repository.getScheduleGridSettings()).toEqual({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] });
    await repository.saveScheduleGridSettings({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] });
    expect(await repository.getScheduleGridSettings()).toEqual({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] });
  });

  it("siembra una base vacía una sola vez sin sobrescribir datos posteriores", async () => {
    const { repository } = createRepository();
    const seed = createInitialScheduleSnapshot();

    await repository.bootstrap(seed);
    expect(await repository.getSnapshot()).toMatchObject({
      baseClasses: expect.arrayContaining(seed.baseClasses),
      weeklyChanges: expect.arrayContaining(seed.weeklyChanges),
    });
    await repository.deleteWeekChanges(DEMO_WEEK_START);
    await repository.bootstrap(seed);

    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
    expect(await repository.getScheduleGridSettings()).toEqual({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] });
  });

  it("no siembra ni reemplaza una base que ya contiene registros", async () => {
    const { database, repository } = createRepository();
    const existing = createInitialScheduleSnapshot().locations[0];
    await database.locations.put(existing);

    await repository.bootstrap(createInitialScheduleSnapshot());

    expect(await repository.listLocations()).toEqual([existing]);
    expect(await repository.listBaseClasses()).toEqual([]);
    expect(await database.scheduleBootstrap.get("initial-snapshot")).toEqual({ id: "initial-snapshot", version: 1, state: "legacy-existing" });
  });

  it("reemplaza franjas de forma atómica", async () => {
    const { database, repository } = await seededRepository();
    const before = await repository.listTimeSlots();
    const rejected = vi.spyOn(database.timeSlots, "bulkPut").mockRejectedValueOnce(new Error("fallo controlado"));

    await expect(repository.replaceTimeSlots([{ ...before[0], id: brandId<TimeSlotId>("franja-nueva") }])).rejects.toMatchObject({
      code: "REPOSITORY_ERROR",
    });
    expect(await repository.listTimeSlots()).toEqual(before);
    rejected.mockRestore();

    const replacement = [{ ...before[0], id: brandId<TimeSlotId>("franja-nueva") }];
    await repository.replaceTimeSlots(replacement);
    expect(await repository.listTimeSlots()).toEqual(replacement);
  });

  it("restaura los cambios semanales en una transacción y conserva las clases base", async () => {
    const { repository } = await seededRepository();
    const baseClasses = await repository.listBaseClasses();
    await repository.deleteWeekChanges(DEMO_WEEK_START);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
    expect(await repository.listBaseClasses()).toEqual(baseClasses);
  });

  it("persiste al cerrar y reinstanciar y aísla bases con nombres distintos", async () => {
    const name = "dexie-schedule-repository-reopen";
    const first = await seededRepository(name);
    const expected = await first.repository.getSnapshot();
    first.database.close();
    databases.delete(first.database);

    const reopened = createRepository(name);
    expect(await reopened.repository.getSnapshot()).toEqual(expected);

    const isolated = createRepository("dexie-schedule-repository-isolated");
    expect(await isolated.repository.getSnapshot()).toEqual({
      academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [], baseClasses: [], weeklyChanges: [],
    });
  });

  it("normaliza errores de Dexie y registros incompatibles como RepositoryError", async () => {
    const { database, repository } = createRepository();
    await database.timeSlots.put({ id: "franja-invalida", name: "Inválida", shift: "morning", periodLabel: "1", startTime: "99:00", endTime: "10:00", order: 0, active: true });
    await expect(repository.listTimeSlots()).rejects.toMatchObject({
      code: "REPOSITORY_ERROR",
      details: expect.objectContaining({ operation: "listTimeSlots" }),
    });
    database.close();
    await expect(repository.listLocations()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
  });

  it("rechaza settings corruptos sin devolver un snapshot parcial", async () => {
    const { database, repository } = await seededRepository();
    await database.scheduleGridSettings.put({ id: "schedule-grid", activeDays: ["monday", "feriado"] });

    await expect(repository.getScheduleGridSettings()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    await expect(repository.getSnapshot()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
  });

  it("hace rollback del seed fallido y permite reintentar", async () => {
    const { database, repository } = createRepository();
    const rejected = vi.spyOn(database.subjects, "bulkPut").mockRejectedValueOnce(new Error("fallo controlado"));

    await expect(repository.bootstrap(createInitialScheduleSnapshot())).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    expect(await repository.getSnapshot()).toEqual({
      academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [], baseClasses: [], weeklyChanges: [],
    });
    expect(await database.scheduleBootstrap.get("initial-snapshot")).toBeUndefined();
    rejected.mockRestore();

    await repository.bootstrap(createInitialScheduleSnapshot());
    expect(await repository.listBaseClasses()).not.toEqual([]);
    expect(await database.scheduleBootstrap.get("initial-snapshot")).toEqual({ id: "initial-snapshot", version: 1, state: "seeded" });
  });

  it("hace rollback de reset si una escritura interna falla", async () => {
    const { database, repository } = await seededRepository();
    const before = await repository.getSnapshot();
    const rejected = vi.spyOn(database.subjects, "bulkPut").mockRejectedValueOnce(new Error("fallo controlado"));

    await expect(repository.reset({ ...before, subjects: [] })).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    expect(await repository.getSnapshot()).toEqual(before);
    rejected.mockRestore();
  });
});
