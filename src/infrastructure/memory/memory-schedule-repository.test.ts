import { describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type {
  AcademicYearId,
  BaseClassId,
  GroupId,
  InstitutionId,
  LocationId,
  SubjectId,
  TimeSlotId,
  WeeklyChangeId,
} from "@/domain/schedule/types";
import { MemoryScheduleRepository } from "./memory-schedule-repository";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { scheduleRepositoryContract } from "@/test/contracts/schedule-repository.contract";

function repository() {
  return new MemoryScheduleRepository(createInitialScheduleSnapshot());
}

scheduleRepositoryContract({
  name: "MemoryScheduleRepository",
  createRepository: repository,
  weekWithChanges: DEMO_WEEK_START,
});

describe("contrato ScheduleRepository en memoria", () => {
  it("lista, busca, inserta, reemplaza y elimina catálogos", async () => {
    const repo = repository();
    const id = brandId<LocationId>("nueva-localidad");
    const location = {
      id,
      name: "Nueva",
      createdAt: "2026-07-24T10:00:00.000Z",
      updatedAt: "2026-07-24T10:00:00.000Z",
    };
    expect(await repo.findLocation(id)).toBeNull();
    await repo.saveLocation(location);
    expect(await repo.findLocation(id)).toEqual(location);
    await repo.saveLocation({ ...location, name: "Renombrada" });
    expect((await repo.findLocation(id))?.name).toBe("Renombrada");
    await repo.deleteLocation(id);
    expect(await repo.findLocation(id)).toBeNull();
  });

  it("clona entradas y salidas para aislar el estado", async () => {
    const initial = createInitialScheduleSnapshot();
    const repo = new MemoryScheduleRepository(initial);
    initial.locations[0].name = "Mutación externa";
    const first = await repo.getSnapshot();
    expect(first.locations[0].name).not.toBe("Mutación externa");
    first.locations[0].name = "Otra mutación";
    expect((await repo.getSnapshot()).locations[0].name).not.toBe("Otra mutación");
  });

  it("filtra clases base y cambios por sus claves", async () => {
    const repo = repository();
    const snapshot = await repo.getSnapshot();
    expect(await repo.listBaseClasses(snapshot.academicYears[1].id)).toHaveLength(0);
    expect(await repo.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(3);
    expect(await repo.listWeeklyChanges("2026-07-27" as typeof DEMO_WEEK_START)).toHaveLength(0);
  });

  it("reemplaza movimiento y cancelación de la misma clase/semana", async () => {
    const repo = repository();
    const snapshot = await repo.getSnapshot();
    const original = snapshot.weeklyChanges.find((item) => item.type === "move");
    if (!original || original.type !== "move") throw new Error("Fixture inválido");
    await repo.saveWeeklyChange({
      id: brandId<WeeklyChangeId>("reemplazo"),
      type: "cancellation",
      weekStart: original.weekStart,
      baseClassId: original.baseClassId,
      createdAt: original.createdAt,
      updatedAt: original.updatedAt,
    });
    const changes = await repo.listWeeklyChanges(DEMO_WEEK_START);
    expect(changes.filter((item) => item.type !== "extra" && item.baseClassId === original.baseClassId)).toHaveLength(1);
    expect(changes.find((item) => item.id === "reemplazo")?.type).toBe("cancellation");
  });

  it("restaura una semana atómicamente", async () => {
    const repo = repository();
    await repo.deleteWeekChanges(DEMO_WEEK_START);
    expect(await repo.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(0);
  });

  it("un fallo simulado de restauración no modifica el estado", async () => {
    const repo = repository();
    const before = await repo.getSnapshot();
    repo.failNext("restore");
    await expect(repo.deleteWeekChanges(DEMO_WEEK_START)).rejects.toMatchObject({
      code: "REPOSITORY_ERROR",
    });
    expect(await repo.getSnapshot()).toEqual(before);
  });

  it("consume cada fallo simulado una sola vez y permite reset", async () => {
    const repo = repository();
    repo.failNext("read");
    await expect(repo.getCatalogs()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    await expect(repo.getCatalogs()).resolves.toBeDefined();
    const empty = createInitialScheduleSnapshot();
    empty.baseClasses = [];
    await repo.reset(empty);
    expect(await repo.listBaseClasses()).toHaveLength(0);
  });

  it("cumple las operaciones CRUD del resto del contrato", async () => {
    const repo = repository();
    const snapshot = await repo.getSnapshot();
    expect((await repo.getCatalogs()).academicYears).toHaveLength(2);

    const year = { ...snapshot.academicYears[0], id: brandId<AcademicYearId>("year-x") };
    await repo.saveAcademicYear(year);
    expect(await repo.findAcademicYear(year.id)).toEqual(year);
    expect(await repo.listAcademicYears()).toContainEqual(year);
    await repo.deleteAcademicYear(year.id);

    const institution = { ...snapshot.institutions[0], id: brandId<InstitutionId>("institution-x") };
    await repo.saveInstitution(institution);
    expect(await repo.findInstitution(institution.id)).toEqual(institution);
    expect(await repo.listInstitutions()).toContainEqual(institution);
    await repo.deleteInstitution(institution.id);

    const subject = { ...snapshot.subjects[0], id: brandId<SubjectId>("subject-x") };
    await repo.saveSubject(subject);
    expect(await repo.findSubject(subject.id)).toEqual(subject);
    expect(await repo.listSubjects()).toContainEqual(subject);
    await repo.deleteSubject(subject.id);

    const group = { ...snapshot.groups[0], id: brandId<GroupId>("group-x") };
    await repo.saveGroup(group);
    expect(await repo.findGroup(group.id)).toEqual(group);
    expect(await repo.listGroups()).toContainEqual(group);
    await repo.deleteGroup(group.id);

    const slot = { ...snapshot.timeSlots[0], id: brandId<TimeSlotId>("slot-x") };
    await repo.saveTimeSlot(slot);
    expect(await repo.findTimeSlot(slot.id)).toEqual(slot);
    expect(await repo.listTimeSlots()).toContainEqual(slot);
    await repo.deleteTimeSlot(slot.id);

    const base = { ...snapshot.baseClasses[0], id: brandId<BaseClassId>("base-x") };
    await repo.saveBaseClass(base);
    expect(await repo.findBaseClass(base.id)).toEqual(base);
    await repo.deleteBaseClass(base.id);

    const change = snapshot.weeklyChanges[0];
    expect(await repo.findWeeklyChange(change.id)).toEqual(change);
    await repo.deleteWeeklyChange(change.id);
    expect(await repo.findWeeklyChange(change.id)).toBeNull();
  });

  it.each(["save", "delete", "reset"] as const)("simula fallo de %s", async (operation) => {
    const repo = repository();
    const snapshot = await repo.getSnapshot();
    repo.failNext(operation);
    const promise =
      operation === "save"
        ? repo.saveSubject(snapshot.subjects[0])
        : operation === "delete"
          ? repo.deleteSubject(snapshot.subjects[0].id)
          : repo.reset(snapshot);
    await expect(promise).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
  });
});
