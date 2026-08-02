import { createClient, type User } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { RepositoryError } from "@/domain/shared/errors";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { scheduleRepositoryContract } from "@/test/contracts/schedule-repository.contract";
import type { Database } from "./database.types";
import { CloudScheduleRepository } from "./cloud-schedule-repository";
import { toAcademicYearInsert, toBaseClassInsert, toInstitutionInsert, toLocationInsert, toScheduleGridSettingsInsert, toStudentGroupInsert, toSubjectInsert, toTimeSlotInsert, toWeeklyChangeInsert } from "./mappers/supabase-schedule-mappers";

const OWNER = "00000000-0000-0000-0000-0000000000a1";

type RequestCapture = {
  path: string;
  method: string;
  body: string;
};
type JsonRecord = Record<string, unknown>;
const isJsonRecord = (value: unknown): value is JsonRecord => typeof value === "object" && value !== null && !Array.isArray(value);
const property = (value: unknown, key: string): unknown => isJsonRecord(value) ? value[key] : undefined;

function authenticatedUser(): User {
  return {
    id: OWNER,
    aud: "authenticated",
    role: "authenticated",
    email: "docente@example.test",
    email_confirmed_at: "2026-07-01T00:00:00.000Z",
    phone: "",
    confirmed_at: "2026-07-01T00:00:00.000Z",
    last_sign_in_at: "2026-07-01T00:00:00.000Z",
    app_metadata: {},
    user_metadata: {},
    identities: [],
    created_at: "2026-07-01T00:00:00.000Z",
    updated_at: "2026-07-01T00:00:00.000Z",
    is_anonymous: false,
  };
}

function createRepository(options?: {
  failTable?: string;
  rows?: Record<string, unknown[]>;
  stateful?: boolean;
}) {
  const requests: RequestCapture[] = [];
  const state = structuredClone(options?.rows ?? {});
  const rowsFor = (table: string) => options?.stateful ? (state[table] ??= []) : (options?.rows?.[table] ?? []);
  const filteredRows = (table: string, url: URL) => rowsFor(table).filter((row) => {
    if (!row || typeof row !== "object") return false;
    return [...url.searchParams.entries()].every(([key, value]) => {
      if (!value.startsWith("eq.")) return true;
      return String(property(row, key)) === value.slice(3);
    });
  });
  const writeRow = (table: string, body: string) => {
    const value: unknown = JSON.parse(body);
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    if (!isJsonRecord(value)) return;
    const row = value;
    const records = rowsFor(table);
    const current = records.findIndex((candidate) => property(candidate, "id") === row.id && property(candidate, "user_id") === row.user_id);
    const timestamps = { created_at: "2026-07-01T00:00:00.000Z", updated_at: "2026-07-02T00:00:00.000Z" };
    const next = { ...timestamps, ...row, ...(current >= 0 ? { created_at: property(records[current], "created_at") } : {}) };
    if (current >= 0) records[current] = next; else records.push(next);
  };
  const deleteRows = (table: string, url: URL) => {
    state[table] = rowsFor(table).filter((row) => !filteredRows(table, url).includes(row));
  };
  const resetRows = (body: string) => {
    const request: unknown = JSON.parse(body);
    if (!isJsonRecord(request) || !isJsonRecord(request.p_snapshot)) return;
    const snapshot = request.p_snapshot;
    const tables: ReadonlyArray<readonly [string, string]> = [
      ["academicYears", "academic_years"], ["locations", "locations"], ["institutions", "institutions"],
      ["subjects", "subjects"], ["groups", "student_groups"], ["timeSlots", "time_slots"],
      ["baseClasses", "base_classes"], ["weeklyChanges", "weekly_changes"],
    ];
    for (const [key, table] of tables) {
      state[table] = Array.isArray(snapshot[key]) ? snapshot[key].map((row) => ({ created_at: "2026-07-01T00:00:00.000Z", updated_at: "2026-07-02T00:00:00.000Z", ...(isJsonRecord(row) ? row : {}) })) : [];
    }
  };
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const path = url.pathname;
    const table = path.split("/").at(-1) ?? "";
    const body = await request.text();
    requests.push({
      path,
      method: request.method,
      body,
    });

    if (table === options?.failTable) {
      return new Response(JSON.stringify({ code: "42501", message: "private SQL details" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      });
    }

    if (options?.stateful && path.endsWith("/rpc/reset_schedule_snapshot")) resetRows(body);
    if (options?.stateful && path.endsWith("/rpc/restore_week")) {
      const payload: unknown = JSON.parse(body);
      const weekStart = isJsonRecord(payload) && typeof payload.p_week_start === "string" ? payload.p_week_start : "";
      state.weekly_changes = rowsFor("weekly_changes").filter((row) => property(row, "week_start") !== weekStart);
    }
    if (options?.stateful && request.method === "POST" && !path.includes("/rpc/")) writeRow(table, requests.at(-1)?.body ?? "{}");
    if (options?.stateful && request.method === "DELETE") deleteRows(table, url);
    const rows = options?.stateful ? filteredRows(table, url) : (options?.rows?.[table] ?? []);
    const payload = (request.headers.get("accept")?.includes("vnd.pgrst.object") || url.searchParams.has("id"))
      ? (rows[0] ?? null)
      : rows;
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const client = createClient<Database>("https://supabase.test", "public-anon-key", {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    global: { fetch },
  });
  vi.spyOn(client.auth, "getUser").mockResolvedValue({
    data: { user: authenticatedUser() },
    error: null,
  });
  return { repository: new CloudScheduleRepository(client), requests };
}

function databaseRows() {
  const snapshot = createInitialScheduleSnapshot();
  const timestamps = { created_at: "2026-07-01T00:00:00.000Z", updated_at: "2026-07-02T00:00:00.000Z" };
  return {
    academic_years: snapshot.academicYears.map((value) => ({ ...toAcademicYearInsert(value, OWNER), ...timestamps })),
    locations: snapshot.locations.map((value) => ({ ...toLocationInsert(value, OWNER), ...timestamps })),
    institutions: snapshot.institutions.map((value) => ({ ...toInstitutionInsert(value, OWNER), ...timestamps })),
    subjects: snapshot.subjects.map((value) => ({ ...toSubjectInsert(value, OWNER), ...timestamps })),
    student_groups: snapshot.groups.map((value) => ({ ...toStudentGroupInsert(value, OWNER), ...timestamps })),
    time_slots: snapshot.timeSlots.map((value) => toTimeSlotInsert(value, OWNER)),
    base_classes: snapshot.baseClasses.map((value) => ({ ...toBaseClassInsert(value, OWNER), ...timestamps })),
    weekly_changes: snapshot.weeklyChanges.map((value) => ({ ...toWeeklyChangeInsert(value, OWNER), ...timestamps })),
    schedule_grid_settings: [{ ...toScheduleGridSettingsInsert({ activeDays: ["monday", "saturday", "sunday"] }, OWNER), updated_at: timestamps.updated_at }],
  };
}

function emptySnapshot() {
  return {
    academicYears: [], locations: [], institutions: [], subjects: [], groups: [],
    timeSlots: [], baseClasses: [], weeklyChanges: [],
  };
}

scheduleRepositoryContract({
  name: "CloudScheduleRepository (transporte Supabase determinista)",
  createRepository: () => createRepository({ rows: databaseRows(), stateful: true }).repository,
  weekWithChanges: DEMO_WEEK_START,
});

describe("CloudScheduleRepository", () => {
  it("usa configuración por defecto solo cuando la fila cloud no existe", async () => {
    const { repository, requests } = createRepository();

    await expect(repository.getScheduleGridSettings()).resolves.toEqual({
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    });
    expect(requests).toHaveLength(1);
    expect(requests[0].path).toBe("/rest/v1/schedule_grid_settings");
  });

  it("persiste settings y CRUD independientes con el usuario autenticado", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const { repository, requests } = createRepository();

    await repository.saveScheduleGridSettings({ activeDays: ["monday", "saturday", "sunday"] });
    await Promise.all([
      repository.saveAcademicYear(snapshot.academicYears[0]),
      repository.saveLocation(snapshot.locations[0]),
      repository.saveInstitution(snapshot.institutions[0]),
      repository.saveSubject(snapshot.subjects[0]),
      repository.saveGroup(snapshot.groups[0]),
      repository.saveTimeSlot(snapshot.timeSlots[0]),
      repository.saveBaseClass(snapshot.baseClasses[0]),
    ]);
    await Promise.all([
      repository.deleteAcademicYear(snapshot.academicYears[0].id),
      repository.deleteLocation(snapshot.locations[0].id),
      repository.deleteInstitution(snapshot.institutions[0].id),
      repository.deleteSubject(snapshot.subjects[0].id),
      repository.deleteGroup(snapshot.groups[0].id),
      repository.deleteTimeSlot(snapshot.timeSlots[0].id),
      repository.deleteBaseClass(snapshot.baseClasses[0].id),
    ]);

    const paths = requests.map((request) => request.path);
    for (const table of [
      "schedule_grid_settings", "academic_years", "locations", "institutions",
      "subjects", "student_groups", "time_slots", "base_classes",
    ]) {
      expect(paths).toContain(`/rest/v1/${table}`);
    }
    expect(requests.some((request) => request.body.includes(OWNER))).toBe(true);
  });

  it("mapea lecturas y búsquedas de todos los recursos del contrato", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const { repository } = createRepository({ rows: databaseRows() });

    await expect(repository.getScheduleGridSettings()).resolves.toEqual({ activeDays: ["monday", "saturday", "sunday"] });
    await expect(repository.listAcademicYears()).resolves.toHaveLength(snapshot.academicYears.length);
    await expect(repository.listLocations()).resolves.toHaveLength(snapshot.locations.length);
    await expect(repository.listInstitutions()).resolves.toHaveLength(snapshot.institutions.length);
    await expect(repository.listSubjects()).resolves.toHaveLength(snapshot.subjects.length);
    await expect(repository.listGroups()).resolves.toHaveLength(snapshot.groups.length);
    await expect(repository.listTimeSlots()).resolves.toHaveLength(snapshot.timeSlots.length);
    await expect(repository.listBaseClasses()).resolves.toHaveLength(snapshot.baseClasses.length);
    await expect(repository.listBaseClasses(snapshot.academicYears[0].id)).resolves.toHaveLength(snapshot.baseClasses.length);
    await expect(repository.listWeeklyChanges()).resolves.toHaveLength(snapshot.weeklyChanges.length);
    await expect(repository.listWeeklyChanges(DEMO_WEEK_START)).resolves.toHaveLength(snapshot.weeklyChanges.length);

    await expect(repository.findAcademicYear(snapshot.academicYears[0].id)).resolves.toMatchObject({ id: snapshot.academicYears[0].id });
    await expect(repository.findLocation(snapshot.locations[0].id)).resolves.toMatchObject({ id: snapshot.locations[0].id });
    await expect(repository.findInstitution(snapshot.institutions[0].id)).resolves.toMatchObject({ id: snapshot.institutions[0].id });
    await expect(repository.findSubject(snapshot.subjects[0].id)).resolves.toMatchObject({ id: snapshot.subjects[0].id });
    await expect(repository.findGroup(snapshot.groups[0].id)).resolves.toMatchObject({ id: snapshot.groups[0].id });
    await expect(repository.findTimeSlot(snapshot.timeSlots[0].id)).resolves.toMatchObject({ id: snapshot.timeSlots[0].id });
    await expect(repository.findBaseClass(snapshot.baseClasses[0].id)).resolves.toMatchObject({ id: snapshot.baseClasses[0].id });
    await expect(repository.findWeeklyChange(snapshot.weeklyChanges[0].id)).resolves.toMatchObject({ id: snapshot.weeklyChanges[0].id });
  });

  it("construye catálogos y snapshot completos después de esperar todas las lecturas", async () => {
    const { repository, requests } = createRepository();

    await expect(repository.getCatalogs()).resolves.toEqual({
      academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [],
    });
    await expect(repository.getSnapshot()).resolves.toEqual(emptySnapshot());

    const paths = requests.map((request) => request.path);
    for (const table of [
      "academic_years", "locations", "institutions", "subjects", "student_groups",
      "time_slots", "base_classes", "weekly_changes",
    ]) expect(paths).toContain(`/rest/v1/${table}`);
  });

  it("rechaza un snapshot completo si una lectura de catálogo falla sin devolver datos parciales", async () => {
    const { repository } = createRepository({ failTable: "subjects" });

    await expect(repository.getSnapshot()).rejects.toMatchObject({
      code: "REPOSITORY_ERROR",
      message: "Falló la operación de repository: listSubjects.",
    });
  });

  it("normaliza fallos de escritura independientes sin filtrar detalles del backend", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const failures = [
      ["schedule_grid_settings", () => createRepository({ failTable: "schedule_grid_settings" }).repository.saveScheduleGridSettings({ activeDays: ["monday"] })],
      ["academic_years", () => createRepository({ failTable: "academic_years" }).repository.saveAcademicYear(snapshot.academicYears[0])],
      ["locations", () => createRepository({ failTable: "locations" }).repository.saveLocation(snapshot.locations[0])],
      ["institutions", () => createRepository({ failTable: "institutions" }).repository.saveInstitution(snapshot.institutions[0])],
      ["subjects", () => createRepository({ failTable: "subjects" }).repository.saveSubject(snapshot.subjects[0])],
      ["student_groups", () => createRepository({ failTable: "student_groups" }).repository.saveGroup(snapshot.groups[0])],
      ["time_slots", () => createRepository({ failTable: "time_slots" }).repository.saveTimeSlot(snapshot.timeSlots[0])],
      ["base_classes", () => createRepository({ failTable: "base_classes" }).repository.saveBaseClass(snapshot.baseClasses[0])],
    ] as const;

    for (const [, operation] of failures) {
      await expect(operation()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    }
  });

  it("normaliza fallos de borrado y no interpreta una respuesta cloud errónea como éxito", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const failures = [
      ["academic_years", () => createRepository({ failTable: "academic_years" }).repository.deleteAcademicYear(snapshot.academicYears[0].id)],
      ["locations", () => createRepository({ failTable: "locations" }).repository.deleteLocation(snapshot.locations[0].id)],
      ["institutions", () => createRepository({ failTable: "institutions" }).repository.deleteInstitution(snapshot.institutions[0].id)],
      ["subjects", () => createRepository({ failTable: "subjects" }).repository.deleteSubject(snapshot.subjects[0].id)],
      ["student_groups", () => createRepository({ failTable: "student_groups" }).repository.deleteGroup(snapshot.groups[0].id)],
      ["time_slots", () => createRepository({ failTable: "time_slots" }).repository.deleteTimeSlot(snapshot.timeSlots[0].id)],
      ["base_classes", () => createRepository({ failTable: "base_classes" }).repository.deleteBaseClass(snapshot.baseClasses[0].id)],
      ["weekly_changes", () => createRepository({ failTable: "weekly_changes" }).repository.deleteWeeklyChange(snapshot.weeklyChanges[0].id)],
    ] as const;

    for (const [, operation] of failures) {
      await expect(operation()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    }
  });

  it("restaura una semana mediante la RPC transaccional existente", async () => {
    const { repository, requests } = createRepository();

    await repository.deleteWeekChanges(DEMO_WEEK_START);

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ path: "/rest/v1/rpc/restore_week", method: "POST" });
    expect(requests[0].body).toContain(DEMO_WEEK_START);
  });

  it("guarda cambios semanales y restaura snapshots mediante RPCs atómicas", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const { repository, requests } = createRepository();

    await repository.saveWeeklyChange(snapshot.weeklyChanges[0]);
    await repository.reset({ ...snapshot, weeklyChanges: [] });

    expect(requests).toHaveLength(2);
    expect(requests[0]).toMatchObject({ path: "/rest/v1/rpc/save_weekly_change", method: "POST" });
    expect(requests[0].body).toContain("cambio-movido");
    expect(requests[1]).toMatchObject({ path: "/rest/v1/rpc/reset_schedule_snapshot", method: "POST" });
    expect(requests[1].body).toContain("academicYears");
    expect(requests[1].body).toContain("\"weeklyChanges\":[]");
  });

  it("normaliza un fallo de la RPC de reset sin interpretarlo como éxito", async () => {
    const { repository } = createRepository({ failTable: "reset_schedule_snapshot" });

    await expect(repository.reset(createInitialScheduleSnapshot())).rejects.toBeInstanceOf(RepositoryError);
  });
});
