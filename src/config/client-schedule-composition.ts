import { createScheduleSnapshotForDevelopmentFixture } from "@/config/development-schedule-fixtures";
import { installClientScheduleRepository, scheduleApplication } from "@/config/prototype-composition";
import { LocalSessionService, InMemoryLocalKeyStore } from "@/application/local-session/local-session-service";
import { LocalSessionCryptoAdapter } from "@/infrastructure/local/crypto/local-session-crypto-adapter";
import { LocalCryptoService } from "@/infrastructure/local/crypto/local-crypto-service";
import { LocalProtectionTransition } from "@/infrastructure/local/crypto/local-protection-transition";
import { DEFAULT_SCHEDULE_DATABASE_NAME, ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";
import { DexieLocalProtectionTransitionAdapter, DexieLocalSessionStorageAdapter } from "@/infrastructure/persistence/local/dexie-local-session-adapters";
import { EncryptedDexieScheduleRepository } from "@/infrastructure/persistence/local/encrypted-dexie-schedule-repository";
import { createBrowserSupabaseClient } from "@/infrastructure/supabase/supabase-client";
import { createScheduleRepository } from "@/infrastructure/repositories/create-schedule-repository";
import { CloudScheduleRepository } from "@/infrastructure/supabase/cloud-schedule-repository";
import type { ScheduleSnapshot } from "@/domain/schedule/types";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { LocalSessionStatus } from "@/application/local-session/local-session-types";

/**
 * Superficie que necesita la presentación. La composición real añade la base
 * Dexie y el repository cifrado; las pruebas pueden aportar una composición
 * efímera, explícitamente inyectada, sin inicializar infraestructura local.
 */
export type ClientScheduleSession = Pick<LocalSessionService, "createProtection" | "unlock" | "lock"> & {
  getStatus(): LocalSessionStatus;
};
export type ClientScheduleComposition = {
  database?: ScheduleDatabase;
  session: ClientScheduleSession;
  activate: () => Promise<ScheduleRepository>;
  application: typeof scheduleApplication;
};
type BrowserClientScheduleComposition = ClientScheduleComposition & {
  database: ScheduleDatabase;
  session: LocalSessionService;
  activate: () => Promise<EncryptedDexieScheduleRepository>;
};
export type ClientScheduleCompositionOptions = { databaseName?: string; seed?: ScheduleSnapshot };
const compositions = new Map<string, Promise<BrowserClientScheduleComposition>>();

export function createClientScheduleComposition(options: ClientScheduleCompositionOptions = {}): Promise<BrowserClientScheduleComposition> {
  if (typeof window === "undefined") return Promise.reject(new Error("La composición local sólo puede iniciarse en el navegador."));
  const databaseName = options.databaseName ?? DEFAULT_SCHEDULE_DATABASE_NAME;
  const existing = compositions.get(databaseName); if (existing) return existing;
  const composition = (async () => {
    const database = new ScheduleDatabase(databaseName); await database.open();
    const storage = new DexieLocalSessionStorageAdapter(database); const primitives = new LocalCryptoService();
    const session = new LocalSessionService({ metadata: storage, credentials: storage, crypto: new LocalSessionCryptoAdapter(primitives), transition: new DexieLocalProtectionTransitionAdapter(database, new LocalProtectionTransition(primitives)), keyStore: new InMemoryLocalKeyStore() });
    await session.initialize();
    const seed = options.seed ?? createScheduleSnapshotForDevelopmentFixture(process.env.NODE_ENV, window.location.search);
    const activate = async () => { const repository = new EncryptedDexieScheduleRepository(database, session, primitives); await repository.bootstrap(seed); installClientScheduleRepository(repository); return repository; };
    return { database, session, activate, application: scheduleApplication };
  })().catch((error: unknown) => { compositions.delete(databaseName); throw error; });
  compositions.set(databaseName, composition); return composition;
}

/** La composición cloud se crea sólo después de autenticar al usuario. */
export async function createCloudScheduleComposition(): Promise<ClientScheduleComposition> {
  if (typeof window === "undefined") throw new Error("La composición cloud sólo puede iniciarse en el navegador.");
  const repository = await createScheduleRepository("cloud", {
    createLocalRepository: async () => { throw new Error("La composición cloud no debe abrir el almacenamiento local."); },
    createCloudRepository: () => new CloudScheduleRepository(createBrowserSupabaseClient()),
  });
  return {
    session: {
      getStatus: () => ({ status: "unlocked" }),
      createProtection: async () => { throw new Error("La protección local no aplica al modo cloud."); },
      unlock: async () => { throw new Error("El modo cloud requiere autenticación."); },
      lock: () => undefined,
    },
    activate: async () => { installClientScheduleRepository(repository); return repository; },
    application: scheduleApplication,
  };
}
