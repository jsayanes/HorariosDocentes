import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import {
  InMemoryLocalKeyStore,
  LocalSessionService,
} from "./local-session-service";
import {
  LocalSessionLockedError,
  LocalSessionProtectionError,
  LocalSessionStateError,
  LocalSessionUnlockError,
  PasswordConfirmationMismatchError,
  WeakLocalPasswordError,
} from "./local-session-errors";
import type {
  LocalSessionCryptoPort,
  LocalSessionTransitionPort,
} from "./local-session-ports";
import { LocalSessionCryptoAdapter } from "@/infrastructure/local/crypto/local-session-crypto-adapter";
import { LocalCryptoService } from "@/infrastructure/local/crypto/local-crypto-service";
import { LocalProtectionTransition } from "@/infrastructure/local/crypto/local-protection-transition";
import {
  DexieLocalProtectionTransitionAdapter,
  DexieLocalSessionStorageAdapter,
} from "@/infrastructure/persistence/local/dexie-local-session-adapters";
import { ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";

const databases = new Set<ScheduleDatabase>();
let sequence = 0;
const password = "contraseña de prueba";
const fixedNow = () => "2026-07-25T12:00:00.000Z";

function createDatabase(): ScheduleDatabase {
  const database = new ScheduleDatabase(`local-session-${sequence += 1}`);
  databases.add(database);
  return database;
}

function createDeferred<T>() {
  let resolvePromise: (value: T) => void = () => {
    throw new Error("La promesa controlada todavía no está inicializada.");
  };
  const promise = new Promise<T>((resolve) => { resolvePromise = resolve; });
  return { promise, resolve: (value: T) => resolvePromise(value) };
}

async function createService(database: ScheduleDatabase, options: {
  crypto?: LocalSessionCryptoPort;
  transition?: LocalSessionTransitionPort;
  keyStore?: InMemoryLocalKeyStore;
} = {}) {
  await database.open();
  const storage = new DexieLocalSessionStorageAdapter(database);
  const primitives = new LocalCryptoService({ passwordIterations: 1_000 });
  const crypto = options.crypto ?? new LocalSessionCryptoAdapter(primitives, { now: fixedNow });
  const transition = options.transition ?? new DexieLocalProtectionTransitionAdapter(
    database,
    new LocalProtectionTransition(primitives, { now: fixedNow }),
  );
  const service = new LocalSessionService({
    metadata: storage,
    credentials: storage,
    crypto,
    transition,
    keyStore: options.keyStore,
  });
  await service.initialize();
  return { service, primitives, storage };
}

async function createProtectedService(database: ScheduleDatabase) {
  const first = await createService(database);
  await first.service.createProtection(password, password);
  first.service.lock();
  return createService(database);
}

afterEach(async () => {
  await Promise.all([...databases].map(async (database) => {
    database.close();
    await database.delete();
  }));
  databases.clear();
});

describe("LocalSessionService", () => {
  it("inicializa una base sin protección sin crear ni retener una clave", async () => {
    const database = createDatabase();
    const { service } = await createService(database);

    expect(service.getStatus()).toEqual({ status: "unprotected" });
    expect(service.isUnlocked()).toBe(false);
    expect(() => service.getKeyOrThrow()).toThrow(LocalSessionLockedError);
  });

  it("inicializa una base protegida como bloqueada y no reutiliza la clave de otra instancia", async () => {
    const database = createDatabase();
    const first = await createService(database);
    await first.service.createProtection(password, password);
    expect(first.service.isUnlocked()).toBe(true);

    const second = await createService(database);
    expect(second.service.getStatus()).toEqual({ status: "locked" });
    expect(second.service.isUnlocked()).toBe(false);
    expect(() => second.service.getKeyOrThrow()).toThrow(LocalSessionLockedError);
  });

  it("normaliza metadata transitioning e incompatible como error recuperable", async () => {
    const transitioning = createDatabase();
    await transitioning.open();
    await transitioning.localProtectionMetadata.put({
      id: "local-protection", version: 1, state: "transitioning", encryptedSchemaVersion: null, updatedAt: fixedNow(),
    });
    const first = await createService(transitioning);
    expect(first.service.getStatus().status).toBe("error");

    const incompatible = createDatabase();
    await incompatible.open();
    await incompatible.table("localProtectionMetadata").put({
      id: "local-protection", version: 1, state: "unknown", encryptedSchemaVersion: null, updatedAt: fixedNow(),
    });
    const second = await createService(incompatible);
    expect(second.service.getStatus().status).toBe("error");
  });

  it("crea protección con Web Crypto real, persiste la credencial y mantiene la clave solo después del éxito", async () => {
    const database = createDatabase();
    const { service } = await createService(database);

    await service.createProtection(password, password);

    expect(service.getStatus()).toEqual({ status: "unlocked" });
    expect(service.getKeyOrThrow().type).toBe("secret");
    expect(await database.localCredentials.count()).toBe(1);
    expect(await database.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "protected" });
    expect(JSON.stringify(service.getStatus())).not.toContain(password);
  });

  it.each([
    ["contraseña vacía", "", password, WeakLocalPasswordError],
    ["confirmación vacía", password, "", WeakLocalPasswordError],
    ["confirmación diferente", password, "otra contraseña", PasswordConfirmationMismatchError],
    ["contraseña demasiado corta", "corta", "corta", WeakLocalPasswordError],
  ])("rechaza %s sin iniciar la transición", async (_caseName, candidate, confirmation, errorType) => {
    const database = createDatabase();
    const { service } = await createService(database);

    await expect(service.createProtection(candidate, confirmation)).rejects.toBeInstanceOf(errorType);
    expect(service.getStatus()).toEqual({ status: "unprotected" });
    expect(await database.localCredentials.count()).toBe(0);
    expect(() => service.getKeyOrThrow()).toThrow(LocalSessionLockedError);
  });

  it("limpia la clave y conserva un estado no protegido cuando la transición falla", async () => {
    const database = createDatabase();
    const failingTransition: LocalSessionTransitionPort = {
      protect: async () => { throw new Error("Fallo de transición controlado"); },
    };
    const { service } = await createService(database, { transition: failingTransition });

    await expect(service.createProtection(password, password)).rejects.toBeInstanceOf(LocalSessionProtectionError);
    expect(service.getStatus()).toEqual({ status: "unprotected" });
    expect(await database.localCredentials.count()).toBe(0);
    expect(() => service.getKeyOrThrow()).toThrow(LocalSessionLockedError);
  });

  it("normaliza el fallo de creación de credencial y no deja una sesión desbloqueada", async () => {
    const database = createDatabase();
    const failingCrypto: LocalSessionCryptoPort = {
      createCredential: async () => { throw new Error("Fallo criptográfico controlado"); },
      unlockCredential: async () => { throw new Error("No corresponde"); },
    };
    const { service } = await createService(database, { crypto: failingCrypto });

    await expect(service.createProtection(password, password)).rejects.toBeInstanceOf(LocalSessionProtectionError);
    expect(service.getStatus()).toEqual({ status: "unprotected" });
  });

  it("desbloquea con la contraseña correcta y guarda la clave solamente en memoria", async () => {
    const database = createDatabase();
    const { service } = await createProtectedService(database);

    await service.unlock(password);

    expect(service.getStatus()).toEqual({ status: "unlocked" });
    expect(service.getKeyOrThrow().extractable).toBe(false);
  });

  it("rechaza contraseña incorrecta, credencial ausente y metadata no protegida sin alterar la credencial", async () => {
    const database = createDatabase();
    const { service } = await createProtectedService(database);
    const credential = await database.localCredentials.get("primary");

    await expect(service.unlock("contraseña incorrecta")).rejects.toBeInstanceOf(LocalSessionUnlockError);
    expect(service.getStatus()).toEqual({ status: "locked" });
    expect(await database.localCredentials.get("primary")).toEqual(credential);

    await database.localCredentials.clear();
    await expect(service.unlock(password)).rejects.toBeInstanceOf(LocalSessionUnlockError);
    await database.localProtectionMetadata.put({
      id: "local-protection", version: 1, state: "unprotected", encryptedSchemaVersion: null, updatedAt: fixedNow(),
    });
    await expect(service.unlock(password)).rejects.toBeInstanceOf(LocalSessionUnlockError);
  });

  it("reutiliza el mismo desbloqueo pendiente y evita una segunda derivación", async () => {
    const database = createDatabase();
    await createProtectedService(database);
    const credential = await database.localCredentials.get("primary");
    if (!credential) throw new Error("Falta la credencial de prueba.");
    const primitives = new LocalCryptoService({ passwordIterations: 1_000 });
    const key = await primitives.unlockLocalCredential(password, credential);
    const pending = createDeferred<CryptoKey>();
    const started = createDeferred<void>();
    let calls = 0;
    const crypto: LocalSessionCryptoPort = {
      createCredential: async () => { throw new Error("No corresponde"); },
      unlockCredential: async () => {
        calls += 1;
        started.resolve();
        return pending.promise;
      },
    };
    const { service } = await createService(database, { crypto });
    const first = service.unlock(password);
    await started.promise;
    const second = service.unlock(password);
    expect(second).toBe(first);
    expect(calls).toBe(1);
    pending.resolve(key);
    await first;
    expect(service.getStatus()).toEqual({ status: "unlocked" });
  });

  it("bloquea de forma idempotente sin borrar credencial ni datos y getKeyOrThrow vuelve a fallar", async () => {
    const database = createDatabase();
    const { service } = await createProtectedService(database);
    await service.unlock(password);
    const credential = await database.localCredentials.get("primary");

    service.lock();
    service.lock();

    expect(service.getStatus()).toEqual({ status: "locked" });
    expect(await database.localCredentials.get("primary")).toEqual(credential);
    expect(await database.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "protected" });
    expect(() => service.getKeyOrThrow()).toThrow(LocalSessionLockedError);
  });

  it("impide proteger o desbloquear en estados incompatibles", async () => {
    const database = createDatabase();
    const { service } = await createService(database);
    await expect(service.unlock(password)).rejects.toBeInstanceOf(LocalSessionStateError);
    await service.createProtection(password, password);
    await expect(service.createProtection(password, password)).rejects.toBeInstanceOf(LocalSessionStateError);
  });

  it("el key store no serializa ni persiste la referencia de la CryptoKey", async () => {
    const database = createDatabase();
    const keyStore = new InMemoryLocalKeyStore();
    const { service } = await createService(database, { keyStore });
    await service.createProtection(password, password);

    expect(JSON.stringify(keyStore)).toBe("{}");
    service.lock();
    expect(keyStore.get()).toBeNull();
  });
});
