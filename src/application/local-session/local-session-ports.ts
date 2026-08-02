import type { LocalCredential, LocalProtectionMetadata } from "./local-session-types";

export interface LocalSessionMetadataPort {
  getProtectionMetadata(): Promise<LocalProtectionMetadata | null>;
}

export interface LocalSessionCredentialPort {
  getPrimaryCredential(): Promise<LocalCredential | null>;
  savePrimaryCredential(credential: LocalCredential): Promise<void>;
}

export interface LocalSessionTransitionPort {
  protect(credential: LocalCredential, key: CryptoKey): Promise<void>;
}

export interface LocalSessionCryptoPort {
  createCredential(password: string): Promise<{ credential: LocalCredential; key: CryptoKey }>;
  unlockCredential(password: string, credential: LocalCredential): Promise<CryptoKey>;
}

export interface LocalSessionKeyStore {
  set(key: CryptoKey): void;
  get(): CryptoKey | null;
  clear(): void;
}
