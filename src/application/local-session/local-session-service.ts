import {
  LocalSessionLockedError,
  LocalSessionProtectionError,
  LocalSessionStateError,
  LocalSessionUnlockError,
  PasswordConfirmationMismatchError,
  WeakLocalPasswordError,
} from "./local-session-errors";
import type {
  LocalSessionCredentialPort,
  LocalSessionCryptoPort,
  LocalSessionKeyStore,
  LocalSessionMetadataPort,
  LocalSessionTransitionPort,
} from "./local-session-ports";
import type { LocalProtectionMetadata, LocalSessionStatus } from "./local-session-types";

export const DEFAULT_LOCAL_PASSWORD_MINIMUM_LENGTH = 8;

export class InMemoryLocalKeyStore implements LocalSessionKeyStore {
  #key: CryptoKey | null = null;

  set(key: CryptoKey): void {
    this.#key = key;
  }

  get(): CryptoKey | null {
    return this.#key;
  }

  clear(): void {
    this.#key = null;
  }
}

export type LocalSessionServiceDependencies = {
  metadata: LocalSessionMetadataPort;
  credentials: LocalSessionCredentialPort;
  crypto: LocalSessionCryptoPort;
  transition: LocalSessionTransitionPort;
  keyStore?: LocalSessionKeyStore;
  minimumPasswordLength?: number;
};

function isSupportedMetadata(value: LocalProtectionMetadata | null): value is LocalProtectionMetadata {
  return value !== null
    && (value.state === "unprotected" || value.state === "transitioning" || value.state === "protected")
    && (value.encryptedSchemaVersion === null || (Number.isInteger(value.encryptedSchemaVersion) && value.encryptedSchemaVersion > 0));
}

export class LocalSessionService {
  private readonly keyStore: LocalSessionKeyStore;
  private readonly minimumPasswordLength: number;
  private status: LocalSessionStatus = { status: "unprotected" };
  private initialized = false;
  private protectionPromise: Promise<void> | null = null;
  private unlockPromise: Promise<void> | null = null;

  constructor(private readonly dependencies: LocalSessionServiceDependencies) {
    this.keyStore = dependencies.keyStore ?? new InMemoryLocalKeyStore();
    this.minimumPasswordLength = dependencies.minimumPasswordLength ?? DEFAULT_LOCAL_PASSWORD_MINIMUM_LENGTH;
  }

  getStatus(): LocalSessionStatus {
    return this.status;
  }

  isUnlocked(): boolean {
    return this.status.status === "unlocked" && this.keyStore.get() !== null;
  }

  async initialize(): Promise<LocalSessionStatus> {
    this.keyStore.clear();
    this.initialized = false;
    try {
      const metadata = await this.dependencies.metadata.getProtectionMetadata();
      if (!isSupportedMetadata(metadata)) {
        throw new LocalSessionStateError("La metadata de protección local es incompatible.");
      }
      this.initialized = true;
      if (metadata.state === "unprotected") this.status = { status: "unprotected" };
      else if (metadata.state === "protected") this.status = { status: "locked" };
      else throw new LocalSessionStateError("La protección local está en transición y requiere recuperación.");
    } catch (error) {
      const normalized = error instanceof LocalSessionStateError
        ? error
        : new LocalSessionStateError("No fue posible consultar el estado de protección local.", { cause: error });
      this.status = { status: "error", error: normalized };
    }
    return this.status;
  }

  createProtection(password: string, confirmation: string): Promise<void> {
    if (this.protectionPromise) return this.protectionPromise;
    if (this.unlockPromise) return Promise.reject(new LocalSessionStateError("No se puede proteger mientras la sesión se está desbloqueando."));
    try {
      this.requireInitialized();
      if (this.status.status !== "unprotected") {
        throw new LocalSessionStateError("La base local no está disponible para activar protección.");
      }
      this.validatePassword(password, confirmation);
    } catch (error) {
      return Promise.reject(error);
    }
    this.status = { status: "protecting" };
    const operation = this.performCreateProtection(password);
    this.protectionPromise = operation;
    void operation.finally(() => {
      if (this.protectionPromise === operation) this.protectionPromise = null;
    }).catch(() => undefined);
    return operation;
  }

  unlock(password: string): Promise<void> {
    if (this.unlockPromise) return this.unlockPromise;
    if (this.protectionPromise) return Promise.reject(new LocalSessionStateError("No se puede desbloquear mientras la protección se está activando."));
    try {
      this.requireInitialized();
      if (this.status.status !== "locked") {
        throw new LocalSessionStateError("La base local no está bloqueada.");
      }
    } catch (error) {
      return Promise.reject(error);
    }
    this.status = { status: "unlocking" };
    const operation = this.performUnlock(password);
    this.unlockPromise = operation;
    void operation.finally(() => {
      if (this.unlockPromise === operation) this.unlockPromise = null;
    }).catch(() => undefined);
    return operation;
  }

  lock(): void {
    this.keyStore.clear();
    if (!this.initialized) return;
    this.status = this.status.status === "unprotected" ? { status: "unprotected" } : { status: "locked" };
  }

  getKeyOrThrow(): CryptoKey {
    const key = this.keyStore.get();
    if (this.status.status !== "unlocked" || key === null) throw new LocalSessionLockedError();
    return key;
  }

  private requireInitialized(): void {
    if (!this.initialized) throw new LocalSessionStateError("La sesión local debe inicializarse antes de operar.");
  }

  private validatePassword(password: string, confirmation: string): void {
    if (password.length < this.minimumPasswordLength || confirmation.length < this.minimumPasswordLength) {
      throw new WeakLocalPasswordError(this.minimumPasswordLength);
    }
    if (password !== confirmation) throw new PasswordConfirmationMismatchError();
  }

  private async performCreateProtection(password: string): Promise<void> {
    try {
      const created = await this.dependencies.crypto.createCredential(password);
      await this.dependencies.transition.protect(created.credential, created.key);
      this.keyStore.set(created.key);
      this.status = { status: "unlocked" };
    } catch (error) {
      this.keyStore.clear();
      this.status = { status: "unprotected" };
      throw new LocalSessionProtectionError({ cause: error });
    }
  }

  private async performUnlock(password: string): Promise<void> {
    try {
      const metadata = await this.dependencies.metadata.getProtectionMetadata();
      if (!isSupportedMetadata(metadata) || metadata.state !== "protected") {
        throw new LocalSessionStateError("La base local no está protegida.");
      }
      const credential = await this.dependencies.credentials.getPrimaryCredential();
      if (!credential) throw new LocalSessionStateError("No existe una credencial local para desbloquear.");
      const key = await this.dependencies.crypto.unlockCredential(password, credential);
      this.keyStore.set(key);
      this.status = { status: "unlocked" };
    } catch (error) {
      this.keyStore.clear();
      this.status = { status: "locked" };
      throw new LocalSessionUnlockError({ cause: error });
    }
  }
}
