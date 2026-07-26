import { createScheduleSnapshotForDevelopmentFixture } from "@/config/development-schedule-fixtures";
import { installClientScheduleRepository, scheduleApplication } from "@/config/prototype-composition";
import { DEFAULT_SCHEDULE_DATABASE_NAME, ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";
import { DexieScheduleRepository } from "@/infrastructure/persistence/local/dexie-schedule-repository";
import type { ScheduleSnapshot } from "@/domain/schedule/types";

export type ClientScheduleComposition = {
  database: ScheduleDatabase;
  repository: DexieScheduleRepository;
  application: typeof scheduleApplication;
};

export type ClientScheduleCompositionOptions = {
  databaseName?: string;
  seed?: ScheduleSnapshot;
};

const compositions = new Map<string, Promise<ClientScheduleComposition>>();

/** Crea la composición real sólo en el navegador y reutiliza el bootstrap en Strict Mode. */
export function createClientScheduleComposition(options: ClientScheduleCompositionOptions = {}): Promise<ClientScheduleComposition> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("La composición local sólo puede iniciarse en el navegador."));
  }
  const databaseName = options.databaseName ?? DEFAULT_SCHEDULE_DATABASE_NAME;
  const existing = compositions.get(databaseName);
  if (existing) return existing;

  const composition = (async () => {
    const database = new ScheduleDatabase(databaseName);
    await database.open();
    const repository = new DexieScheduleRepository(database);
    const snapshot = options.seed ?? createScheduleSnapshotForDevelopmentFixture(process.env.NODE_ENV, window.location.search);
    await repository.bootstrap(snapshot);
    installClientScheduleRepository(repository);
    return { database, repository, application: scheduleApplication };
  })().catch((error: unknown) => {
    compositions.delete(databaseName);
    throw error;
  });

  compositions.set(databaseName, composition);
  return composition;
}
