export const LOCAL_CRYPTO_FORMAT_VERSION = 1 as const;
export const PASSWORD_DERIVATION_ALGORITHM = "PBKDF2" as const;
export const PASSWORD_DERIVATION_HASH = "SHA-256" as const;
export const ENCRYPTION_ALGORITHM = "AES-GCM" as const;

export type PersistedKeyDerivationParameters = {
  version: typeof LOCAL_CRYPTO_FORMAT_VERSION;
  algorithm: typeof PASSWORD_DERIVATION_ALGORITHM;
  hash: typeof PASSWORD_DERIVATION_HASH;
  iterations: number;
  salt: string;
};

export type EncryptionContext = {
  scope: string;
  recordType: string;
  recordId: string;
  schemaVersion: number;
};

export type EncryptedPayload = {
  version: typeof LOCAL_CRYPTO_FORMAT_VERSION;
  algorithm: typeof ENCRYPTION_ALGORITHM;
  iv: string;
  ciphertext: string;
};

export type LocalCredentialRecord = {
  version: typeof LOCAL_CRYPTO_FORMAT_VERSION;
  derivation: PersistedKeyDerivationParameters;
  verifier: EncryptedPayload;
  createdAt: string;
};

export type CreatedLocalCredential = {
  record: LocalCredentialRecord;
  key: CryptoKey;
};

export type CreateLocalCredentialOptions = {
  createdAt?: string;
};

export type LocalCryptoServiceOptions = {
  /** Sólo para pruebas: producción usa la constante versionada por defecto. */
  passwordIterations?: number;
  crypto?: Crypto;
};
