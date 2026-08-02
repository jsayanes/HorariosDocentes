import { beforeEach, describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type {
  AcademicYearId,
  GroupId,
  InstitutionId,
  LocationId,
  SubjectId,
  TimeSlotId,
} from "@/domain/schedule/types";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import {
  createAcademicYear,
  createGroup,
  createInstitution,
  createLocation,
  createSubject,
  createTimeSlot,
  deleteAcademicYear,
  deleteCatalogWithReferences,
  deleteGroup,
  deleteInstitution,
  deleteLocation,
  deleteSubject,
  deleteTimeSlot,
  listAcademicYears,
  listGroups,
  listInstitutions,
  listLocations,
  listSubjects,
  listTimeSlots,
  updateAcademicYear,
  updateGroup,
  updateInstitution,
  updateLocation,
  updateSubject,
  updateTimeSlot,
} from "./catalogs";
import { buildCatalogCascadeDeletion, validateDeletion } from "./integrity";

const timestamp = "2026-07-24T12:00:00.000Z";

describe("casos de uso CRUD de catálogos", () => {
  let repository: MemoryScheduleRepository;

  beforeEach(() => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
  });

  it("lista todos los catálogos", async () => {
    const results = await Promise.all([
      listAcademicYears(repository),
      listLocations(repository),
      listInstitutions(repository),
      listSubjects(repository),
      listGroups(repository),
      listTimeSlots(repository),
    ]);
    expect(results.every((result) => result.ok && result.value.length > 0)).toBe(true);
  });

  it("crea y actualiza entidades con nombres normalizados", async () => {
    const snapshot = await repository.getSnapshot();
    const year = {
      id: brandId<AcademicYearId>("year-new"),
      name: "  Año nuevo  ",
      year: 2027,
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const location = {
      id: brandId<LocationId>("location-new"),
      name: "  Ciudad  ",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const institution = {
      id: brandId<InstitutionId>("institution-new"),
      name: "  Instituto  ",
      locationId: snapshot.locations[0].id,
      color: "#123ABC",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const subject = {
      id: brandId<SubjectId>("subject-new"),
      name: "  Arte  ",
      color: "#ABC123",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const group = {
      id: brandId<GroupId>("group-new"),
      name: "  Grupo  ",
      institutionId: snapshot.institutions[0].id,
      subjectId: snapshot.subjects[0].id,
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    for (const result of [
      await createAcademicYear(repository, year),
      await createLocation(repository, location),
      await createInstitution(repository, institution),
      await createSubject(repository, subject),
      await createGroup(repository, group),
    ]) {
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.name).not.toMatch(/^\s|\s$/);
    }

    expect((await updateAcademicYear(repository, { ...year, name: "2027" })).ok).toBe(true);
    expect((await updateLocation(repository, { ...location, name: "Otra" })).ok).toBe(true);
    expect((await updateInstitution(repository, { ...institution, name: "Otro instituto" })).ok).toBe(true);
    expect((await updateSubject(repository, { ...subject, name: "Otra materia" })).ok).toBe(true);
    expect((await updateGroup(repository, { ...group, name: "Otro grupo" })).ok).toBe(true);
  });

  it("valida duplicados, nombres, colores y referencias", async () => {
    const snapshot = await repository.getSnapshot();
    const duplicate = await createLocation(repository, snapshot.locations[0]);
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.error.code).toBe("REFERENCE_CONFLICT");

    const invalidName = await createSubject(repository, {
      ...snapshot.subjects[0],
      id: brandId<SubjectId>("blank"),
      name: "   ",
    });
    expect(invalidName.ok).toBe(false);

    const invalidColor = await createSubject(repository, {
      ...snapshot.subjects[0],
      id: brandId<SubjectId>("bad-color"),
      color: "red",
    });
    expect(invalidColor.ok).toBe(false);

    const invalidInstitution = await createInstitution(repository, {
      ...snapshot.institutions[0],
      id: brandId<InstitutionId>("bad-ref"),
      locationId: brandId<LocationId>("missing"),
    });
    expect(invalidInstitution.ok).toBe(false);

    const invalidGroup = await createGroup(repository, {
      ...snapshot.groups[0],
      id: brandId<GroupId>("bad-group"),
      institutionId: brandId<InstitutionId>("missing"),
    });
    expect(invalidGroup.ok).toBe(false);
    const missingSubject = await createGroup(repository, {
      ...snapshot.groups[0],
      id: brandId<GroupId>("bad-subject"),
      subjectId: brandId<SubjectId>("missing"),
    });
    expect(missingSubject.ok).toBe(false);
  });

  it("detecta todas las referencias antes de eliminar", () => {
    const snapshot = createInitialScheduleSnapshot();
    expect(validateDeletion(snapshot, "academicYear", snapshot.academicYears[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "location", snapshot.locations[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "institution", snapshot.institutions[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "subject", snapshot.subjects[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "group", snapshot.groups[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "timeSlot", snapshot.timeSlots[0].id).ok).toBe(false);
    expect(validateDeletion(snapshot, "location", "free").ok).toBe(true);

    const onlyWeekly = createInitialScheduleSnapshot();
    onlyWeekly.baseClasses = [];
    onlyWeekly.groups = [];
    onlyWeekly.institutions = [];
    expect(validateDeletion(onlyWeekly, "academicYear", onlyWeekly.academicYears[0].id).ok).toBe(false);
    expect(validateDeletion(onlyWeekly, "subject", onlyWeekly.subjects.find((item) => item.id === "programacion")!.id).ok).toBe(false);
    expect(validateDeletion(onlyWeekly, "timeSlot", onlyWeekly.timeSlots[4].id).ok).toBe(false);
  });

  it("crea y actualiza franjas validando rango y orden", async () => {
    const valid = {
      id: brandId<TimeSlotId>("slot-new"),
      name: "Noche",
      startTime: "20:00",
      endTime: "21:00",
      order: 20,
      active: true,
    };
    expect((await createTimeSlot(repository, valid)).ok).toBe(true);
    expect((await updateTimeSlot(repository, { ...valid, endTime: "21:30" })).ok).toBe(true);
    expect((await createTimeSlot(repository, { ...valid, id: brandId<TimeSlotId>("bad-slot"), endTime: "19:00" })).ok).toBe(false);
    expect((await createTimeSlot(repository, { ...valid, id: brandId<TimeSlotId>("bad-order"), order: -1 })).ok).toBe(false);
  });

  it("impide eliminar referencias y elimina entidades libres", async () => {
    const snapshot = await repository.getSnapshot();
    const blocked = await deleteInstitution(repository, snapshot.institutions[0].id);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error.code).toBe("REFERENCE_CONFLICT");

    const missing = await deleteLocation(repository, brandId<LocationId>("missing"));
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe("NOT_FOUND");

    const freeSnapshot = createInitialScheduleSnapshot();
    freeSnapshot.baseClasses = [];
    freeSnapshot.weeklyChanges = [];
    freeSnapshot.groups = [];
    repository = new MemoryScheduleRepository(freeSnapshot);
    expect((await deleteAcademicYear(repository, freeSnapshot.academicYears[0].id)).ok).toBe(true);
    expect((await deleteInstitution(repository, freeSnapshot.institutions[0].id)).ok).toBe(true);
    expect((await deleteSubject(repository, freeSnapshot.subjects[0].id)).ok).toBe(true);
    expect((await deleteGroup(repository, brandId<GroupId>("missing"))).ok).toBe(false);
    expect((await deleteTimeSlot(repository, freeSnapshot.timeSlots[0].id)).ok).toBe(true);
  });

  it("elimina Programación con sus grupos, clases y cambios relacionados en una sola operación", async () => {
    const before = await repository.getSnapshot();
    const subject = before.subjects.find((item) => item.name === "Programación");
    if (!subject) throw new Error("Falta la materia Programación.");
    const expected = buildCatalogCascadeDeletion(before, "subject", subject.id);

    const result = await deleteCatalogWithReferences(
      repository,
      "subject",
      subject.id,
    );

    expect(result).toEqual({ ok: true, value: expected.impact });
    expect(await repository.getSnapshot()).toEqual(expected.snapshot);
    expect(expected.impact.groups).toBeGreaterThan(0);
    expect(expected.impact.baseClasses).toBeGreaterThan(0);
    expect(
      (await repository.getSnapshot()).groups.some(
        (item) => item.name === "Taller de Robótica",
      ),
    ).toBe(false);
  });

  it("calcula y elimina la cadena Montevideo, instituciones, grupos y clases sin afectar registros ajenos", async () => {
    const before = await repository.getSnapshot();
    const location = before.locations.find((item) => item.name === "Montevideo");
    if (!location) throw new Error("Falta la localidad Montevideo.");
    const expected = buildCatalogCascadeDeletion(before, "location", location.id);

    const result = await deleteCatalogWithReferences(
      repository,
      "location",
      location.id,
    );

    expect(result.ok).toBe(true);
    expect(await repository.getSnapshot()).toEqual(expected.snapshot);
    expect(expected.impact.institutions).toBeGreaterThan(0);
    expect(expected.impact.groups).toBeGreaterThan(0);
    expect(
      (await repository.getSnapshot()).institutions.some(
        (item) => item.name === "UTU Informática Buceo",
      ),
    ).toBe(false);
  });

  it("conserva el snapshot completo si falla el reemplazo atómico", async () => {
    const before = await repository.getSnapshot();
    const group = before.groups.find((item) => item.name === "Taller de Robótica");
    if (!group) throw new Error("Falta el grupo Taller de Robótica.");
    repository.failNext("reset");

    const result = await deleteCatalogWithReferences(
      repository,
      "group",
      group.id,
    );

    expect(result.ok).toBe(false);
    expect(await repository.getSnapshot()).toEqual(before);
  });

  it("aplica la eliminación atómica a cada tipo de catálogo y rechaza IDs inexistentes", async () => {
    const initial = createInitialScheduleSnapshot();
    const cases = [
      ["academicYear", initial.academicYears[0].id],
      ["location", initial.locations[0].id],
      ["institution", initial.institutions[0].id],
      ["subject", initial.subjects[0].id],
      ["group", initial.groups[0].id],
      ["timeSlot", initial.timeSlots[0].id],
    ] as const;

    for (const [entity, id] of cases) {
      const isolated = new MemoryScheduleRepository(initial);
      const expected = buildCatalogCascadeDeletion(initial, entity, id);
      const result = await deleteCatalogWithReferences(isolated, entity, id);
      expect(result).toEqual({ ok: true, value: expected.impact });
      expect(await isolated.getSnapshot()).toEqual(expected.snapshot);
    }

    const missing = await deleteCatalogWithReferences(
      new MemoryScheduleRepository(initial),
      "institution",
      "missing",
    );
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe("NOT_FOUND");
  });

});
