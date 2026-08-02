import {
  ConflictError,
  NotFoundError,
  type DomainError,
} from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";
import {
  validateOptionalColor,
  validateRequiredName,
} from "@/domain/schedule/entities/validation";
import { createTimeSlot as createTimeSlotEntity, type TimeSlotInput } from "@/domain/schedule/entities/time-slot";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  AcademicYear,
  AcademicYearId,
  GroupId,
  Institution,
  InstitutionId,
  Location,
  LocationId,
  StudentGroup,
  Subject,
  SubjectId,
  TimeSlot,
  TimeSlotId,
} from "@/domain/schedule/types";

import {
  buildCatalogCascadeDeletion,
  type CatalogDeletionEntity,
  type CatalogDeletionImpact,
  validateDeletion,
  validateGroupReferences,
  validateInstitutionReferences,
} from "./integrity";
import { executeRepositoryOperation } from "./shared";

type CatalogOperations<T, TId extends string> = {
  entityName: string;
  list: () => Promise<T[]>;
  find: (id: TId) => Promise<T | null>;
  save: (value: T) => Promise<void>;
  remove: (id: TId) => Promise<void>;
};

function listCatalog<T>(
  operation: string,
  list: () => Promise<T[]>,
): Promise<Result<T[], DomainError>> {
  return executeRepositoryOperation(operation, async () => ok(await list()));
}

function createCatalog<T extends { id: TId }, TId extends string>(
  operation: string,
  operations: CatalogOperations<T, TId>,
  value: T,
  validate: (value: T) => Promise<Result<T, DomainError>>,
): Promise<Result<T, DomainError>> {
  return executeRepositoryOperation(operation, async () => {
    if (await operations.find(value.id)) {
      return err(new ConflictError(`${operations.entityName} ya existe.`));
    }
    const checked = await validate(value);
    if (!checked.ok) return checked;
    await operations.save(checked.value);
    return checked;
  });
}

function updateCatalog<T extends { id: TId }, TId extends string>(
  operation: string,
  operations: CatalogOperations<T, TId>,
  value: T,
  validate: (value: T) => Promise<Result<T, DomainError>>,
): Promise<Result<T, DomainError>> {
  return executeRepositoryOperation(operation, async () => {
    if (!(await operations.find(value.id))) {
      return err(new NotFoundError(operations.entityName, value.id));
    }
    const checked = await validate(value);
    if (!checked.ok) return checked;
    await operations.save(checked.value);
    return checked;
  });
}

function validateNamed<T extends { name: string }>(
  value: T,
): Promise<Result<T, DomainError>> {
  const name = validateRequiredName(value.name);
  return Promise.resolve(name.ok ? ok({ ...value, name: name.value }) : name);
}

function academicYears(repository: ScheduleRepository): CatalogOperations<AcademicYear, AcademicYearId> {
  return { entityName: "Año lectivo", list: () => repository.listAcademicYears(), find: (id) => repository.findAcademicYear(id), save: (value) => repository.saveAcademicYear(value), remove: (id) => repository.deleteAcademicYear(id) };
}
function locations(repository: ScheduleRepository): CatalogOperations<Location, LocationId> {
  return { entityName: "Localidad", list: () => repository.listLocations(), find: (id) => repository.findLocation(id), save: (value) => repository.saveLocation(value), remove: (id) => repository.deleteLocation(id) };
}
function institutions(repository: ScheduleRepository): CatalogOperations<Institution, InstitutionId> {
  return { entityName: "Institución", list: () => repository.listInstitutions(), find: (id) => repository.findInstitution(id), save: (value) => repository.saveInstitution(value), remove: (id) => repository.deleteInstitution(id) };
}
function subjects(repository: ScheduleRepository): CatalogOperations<Subject, SubjectId> {
  return { entityName: "Materia", list: () => repository.listSubjects(), find: (id) => repository.findSubject(id), save: (value) => repository.saveSubject(value), remove: (id) => repository.deleteSubject(id) };
}
function groups(repository: ScheduleRepository): CatalogOperations<StudentGroup, GroupId> {
  return { entityName: "Grupo", list: () => repository.listGroups(), find: (id) => repository.findGroup(id), save: (value) => repository.saveGroup(value), remove: (id) => repository.deleteGroup(id) };
}
function timeSlots(repository: ScheduleRepository): CatalogOperations<TimeSlot, TimeSlotId> {
  return { entityName: "Franja horaria", list: () => repository.listTimeSlots(), find: (id) => repository.findTimeSlot(id), save: (value) => repository.saveTimeSlot(value), remove: (id) => repository.deleteTimeSlot(id) };
}

async function validateInstitution(repository: ScheduleRepository, value: Institution): Promise<Result<Institution, DomainError>> {
  const named = await validateNamed(value);
  if (!named.ok) return named;
  const color = validateOptionalColor(value.color);
  if (!color.ok) return color;
  const references = validateInstitutionReferences(await repository.getSnapshot(), value);
  return references.ok ? ok({ ...named.value, color: color.value }) : references;
}

async function validateSubject(value: Subject): Promise<Result<Subject, DomainError>> {
  const named = await validateNamed(value);
  if (!named.ok) return named;
  const color = validateOptionalColor(value.color);
  return color.ok ? ok({ ...named.value, color: color.value }) : color;
}

async function validateGroup(repository: ScheduleRepository, value: StudentGroup): Promise<Result<StudentGroup, DomainError>> {
  const named = await validateNamed(value);
  if (!named.ok) return named;
  const color = validateOptionalColor(value.color);
  if (!color.ok) return color;
  const references = validateGroupReferences(await repository.getSnapshot(), value);
  return references.ok ? ok({ ...named.value, color: color.value }) : references;
}

export const listAcademicYears = (repository: ScheduleRepository) => listCatalog("listAcademicYears", academicYears(repository).list);
export const createAcademicYear = (repository: ScheduleRepository, value: AcademicYear) => createCatalog("createAcademicYear", academicYears(repository), value, validateNamed);
export const updateAcademicYear = (repository: ScheduleRepository, value: AcademicYear) => updateCatalog("updateAcademicYear", academicYears(repository), value, validateNamed);
export const listLocations = (repository: ScheduleRepository) => listCatalog("listLocations", locations(repository).list);
export const createLocation = (repository: ScheduleRepository, value: Location) => createCatalog("createLocation", locations(repository), value, validateNamed);
export const updateLocation = (repository: ScheduleRepository, value: Location) => updateCatalog("updateLocation", locations(repository), value, validateNamed);
export const listInstitutions = (repository: ScheduleRepository) => listCatalog("listInstitutions", institutions(repository).list);
export const createInstitution = (repository: ScheduleRepository, value: Institution) => createCatalog("createInstitution", institutions(repository), value, (item) => validateInstitution(repository, item));
export const updateInstitution = (repository: ScheduleRepository, value: Institution) => updateCatalog("updateInstitution", institutions(repository), value, (item) => validateInstitution(repository, item));
export const listSubjects = (repository: ScheduleRepository) => listCatalog("listSubjects", subjects(repository).list);
export const createSubject = (repository: ScheduleRepository, value: Subject) => createCatalog("createSubject", subjects(repository), value, validateSubject);
export const updateSubject = (repository: ScheduleRepository, value: Subject) => updateCatalog("updateSubject", subjects(repository), value, validateSubject);
export const listGroups = (repository: ScheduleRepository) => listCatalog("listGroups", groups(repository).list);
export const createGroup = (repository: ScheduleRepository, value: StudentGroup) => createCatalog("createGroup", groups(repository), value, (item) => validateGroup(repository, item));
export const updateGroup = (repository: ScheduleRepository, value: StudentGroup) => updateCatalog("updateGroup", groups(repository), value, (item) => validateGroup(repository, item));
export const listTimeSlots = (repository: ScheduleRepository) => listCatalog("listTimeSlots", timeSlots(repository).list);

export function createTimeSlot(repository: ScheduleRepository, input: TimeSlotInput): Promise<Result<TimeSlot, DomainError>> {
  const value = createTimeSlotEntity(input);
  return value.ok
    ? createCatalog("createTimeSlot", timeSlots(repository), value.value, async (item) => ok(item))
    : Promise.resolve(value);
}

export function updateTimeSlot(repository: ScheduleRepository, input: TimeSlotInput): Promise<Result<TimeSlot, DomainError>> {
  const value = createTimeSlotEntity(input);
  return value.ok
    ? updateCatalog("updateTimeSlot", timeSlots(repository), value.value, async (item) => ok(item))
    : Promise.resolve(value);
}

async function deleteCatalog<T, TId extends string>(
  repository: ScheduleRepository,
  operation: string,
  entityKey: Parameters<typeof validateDeletion>[1],
  id: TId,
  operations: CatalogOperations<T, TId>,
): Promise<Result<void, DomainError>> {
  return executeRepositoryOperation(operation, async () => {
    if (!(await operations.find(id))) return err(new NotFoundError(operations.entityName, id));
    const allowed = validateDeletion(await repository.getSnapshot(), entityKey, id);
    if (!allowed.ok) return allowed;
    await operations.remove(id);
    return ok(undefined);
  });
}

export const deleteAcademicYear = (repository: ScheduleRepository, id: AcademicYearId) => deleteCatalog(repository, "deleteAcademicYear", "academicYear", id, academicYears(repository));
export const deleteLocation = (repository: ScheduleRepository, id: LocationId) => deleteCatalog(repository, "deleteLocation", "location", id, locations(repository));
export const deleteInstitution = (repository: ScheduleRepository, id: InstitutionId) => deleteCatalog(repository, "deleteInstitution", "institution", id, institutions(repository));
export const deleteSubject = (repository: ScheduleRepository, id: SubjectId) => deleteCatalog(repository, "deleteSubject", "subject", id, subjects(repository));
export const deleteGroup = (repository: ScheduleRepository, id: GroupId) => deleteCatalog(repository, "deleteGroup", "group", id, groups(repository));
export const deleteTimeSlot = (repository: ScheduleRepository, id: TimeSlotId) => deleteCatalog(repository, "deleteTimeSlot", "timeSlot", id, timeSlots(repository));

const catalogNames: Record<CatalogDeletionEntity, string> = {
  academicYear: "Año lectivo",
  location: "Localidad",
  institution: "Institución",
  subject: "Materia",
  group: "Grupo",
  timeSlot: "Franja horaria",
};

function catalogExists(
  snapshot: Awaited<ReturnType<ScheduleRepository["getSnapshot"]>>,
  entity: CatalogDeletionEntity,
  id: string,
): boolean {
  const collection =
    entity === "academicYear"
      ? snapshot.academicYears
      : entity === "location"
        ? snapshot.locations
        : entity === "institution"
          ? snapshot.institutions
          : entity === "subject"
            ? snapshot.subjects
            : entity === "group"
              ? snapshot.groups
              : snapshot.timeSlots;
  return collection.some((item) => item.id === id);
}

export function deleteCatalogWithReferences(
  repository: ScheduleRepository,
  entity: CatalogDeletionEntity,
  id: string,
): Promise<Result<CatalogDeletionImpact, DomainError>> {
  return executeRepositoryOperation("deleteCatalogWithReferences", async () => {
    const current = await repository.getSnapshot();
    if (!catalogExists(current, entity, id)) {
      return err(new NotFoundError(catalogNames[entity], id));
    }
    const deletion = buildCatalogCascadeDeletion(current, entity, id);
    await repository.reset(deletion.snapshot);
    return ok(deletion.impact);
  });
}
