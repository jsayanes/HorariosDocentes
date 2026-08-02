import {
  ENCRYPTION_ALGORITHM,
  LOCAL_CRYPTO_FORMAT_VERSION,
  PASSWORD_DERIVATION_ALGORITHM,
  PASSWORD_DERIVATION_HASH,
  type CreateLocalCredentialOptions,
  type CreatedLocalCredential,
  type EncryptedPayload,
  type EncryptionContext,
  type LocalCredentialRecord,
  type LocalCryptoServiceOptions,
  type PersistedKeyDerivationParameters,
} from "./local-crypto-types";
import {
  InvalidCryptoInputError,
  InvalidPasswordError,
  LocalCryptoError,
  TamperedEncryptedDataError,
  UnsupportedCryptoFormatError,
} from "./local-crypto-errors";

/** Parámetro versionado de producción; cada credencial conserva su propia configuración. */
export const DEFAULT_PBKDF2_ITERATIONS = 210_000;
export const SALT_BYTES = 16;
export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_TAG_LENGTH = 128;

const verifierValue = "horarios-docentes/local-credential-verifier/v1";
const verifierContext: EncryptionContext = {
  scope: "local-auth",
  recordType: "credential-verifier",
  recordId: "primary",
  schemaVersion: LOCAL_CRYPTO_FORMAT_VERSION,
};

function requireWebCrypto(value: Crypto | undefined): Crypto {
  if (!value?.subtle || typeof value.getRandomValues !== "function") {
    throw new LocalCryptoError("Web Crypto no está disponible en este entorno.");
  }
  return value;
}

function assertNonEmptyString(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || value.length === 0) {
    throw new InvalidCryptoInputError(`${field} es obligatorio.`);
  }
}

function isBase64(value: string): boolean {
  return value.length > 0
    && value.length % 4 === 0
    && /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value);
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) throw new InvalidCryptoInputError("No se puede codificar una secuencia vacía.");
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return globalThis.btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  if (typeof value !== "string" || !isBase64(value)) {
    throw new InvalidCryptoInputError("El valor binario codificado es inválido.");
  }
  try {
    const binary = globalThis.atob(value);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    if (bytesToBase64(bytes) !== value) {
      throw new InvalidCryptoInputError("El valor binario codificado es inválido.");
    }
    return bytes;
  } catch (error) {
    if (error instanceof LocalCryptoError) throw error;
    throw new InvalidCryptoInputError("El valor binario codificado es inválido.");
  }
}

function toCanonicalAdditionalData(context: EncryptionContext): Uint8Array {
  assertNonEmptyString(context.scope, "scope");
  assertNonEmptyString(context.recordType, "recordType");
  assertNonEmptyString(context.recordId, "recordId");
  if (!Number.isInteger(context.schemaVersion) || context.schemaVersion <= 0) {
    throw new InvalidCryptoInputError("schemaVersion debe ser un entero positivo.");
  }
  return new TextEncoder().encode(JSON.stringify([
    "horarios-docentes",
    context.scope,
    context.recordType,
    context.recordId,
    context.schemaVersion,
  ]));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export function getCanonicalAdditionalData(context: EncryptionContext): Uint8Array {
  return toCanonicalAdditionalData(context);
}

function assertDerivationParameters(value: unknown): asserts value is PersistedKeyDerivationParameters {
  if (!value || typeof value !== "object") {
    throw new InvalidCryptoInputError("Los parámetros de derivación son inválidos.");
  }
  const parameters = value as Record<string, unknown>;
  if (parameters.version !== LOCAL_CRYPTO_FORMAT_VERSION
    || parameters.algorithm !== PASSWORD_DERIVATION_ALGORITHM
    || parameters.hash !== PASSWORD_DERIVATION_HASH) {
    throw new UnsupportedCryptoFormatError("El formato de derivación no es compatible.");
  }
  if (!Number.isInteger(parameters.iterations) || typeof parameters.iterations !== "number" || parameters.iterations <= 0) {
    throw new InvalidCryptoInputError("Las iteraciones de derivación son inválidas.");
  }
  if (typeof parameters.salt !== "string") {
    throw new InvalidCryptoInputError("El salt de derivación es inválido.");
  }
  base64ToBytes(parameters.salt);
}

function assertPayload(value: unknown): asserts value is EncryptedPayload {
  if (!value || typeof value !== "object") {
    throw new InvalidCryptoInputError("El payload cifrado es inválido.");
  }
  const payload = value as Record<string, unknown>;
  if (payload.version !== LOCAL_CRYPTO_FORMAT_VERSION || payload.algorithm !== ENCRYPTION_ALGORITHM) {
    throw new UnsupportedCryptoFormatError("El formato de cifrado no es compatible.");
  }
  if (typeof payload.iv !== "string" || typeof payload.ciphertext !== "string") {
    throw new InvalidCryptoInputError("El payload cifrado es inválido.");
  }
  const iv = base64ToBytes(payload.iv);
  if (iv.byteLength !== AES_GCM_IV_BYTES) {
    throw new InvalidCryptoInputError("El IV de cifrado es inválido.");
  }
  base64ToBytes(payload.ciphertext);
}

function assertCredential(value: unknown): asserts value is LocalCredentialRecord {
  if (!value || typeof value !== "object") {
    throw new InvalidCryptoInputError("La credencial local es inválida.");
  }
  const credential = value as Record<string, unknown>;
  if (credential.version !== LOCAL_CRYPTO_FORMAT_VERSION) {
    throw new UnsupportedCryptoFormatError("El formato de credencial no es compatible.");
  }
  assertDerivationParameters(credential.derivation);
  assertPayload(credential.verifier);
  assertNonEmptyString(credential.createdAt, "createdAt");
}

function serializeJson(value: unknown): Uint8Array {
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== "string") {
      throw new InvalidCryptoInputError("El valor no se puede serializar como JSON.");
    }
    return new TextEncoder().encode(serialized);
  } catch (error) {
    if (error instanceof LocalCryptoError) throw error;
    throw new InvalidCryptoInputError("El valor no se puede serializar como JSON.");
  }
}

export class LocalCryptoService {
  private readonly crypto: Crypto;
  private readonly passwordIterations: number;

  constructor(options: LocalCryptoServiceOptions = {}) {
    this.crypto = requireWebCrypto(options.crypto ?? globalThis.crypto);
    this.passwordIterations = options.passwordIterations ?? DEFAULT_PBKDF2_ITERATIONS;
    if (!Number.isInteger(this.passwordIterations) || this.passwordIterations <= 0) {
      throw new InvalidCryptoInputError("Las iteraciones de derivación son inválidas.");
    }
  }

  async deriveLocalEncryptionKey(password: string, parameters: PersistedKeyDerivationParameters): Promise<CryptoKey> {
    assertNonEmptyString(password, "La contraseña");
    assertDerivationParameters(parameters);
    try {
      const passwordMaterial = await this.crypto.subtle.importKey(
        "raw",
        toArrayBuffer(new TextEncoder().encode(password)),
        { name: PASSWORD_DERIVATION_ALGORITHM },
        false,
        ["deriveKey"],
      );
      return await this.crypto.subtle.deriveKey(
        {
          name: PASSWORD_DERIVATION_ALGORITHM,
          salt: toArrayBuffer(base64ToBytes(parameters.salt)),
          iterations: parameters.iterations,
          hash: PASSWORD_DERIVATION_HASH,
        },
        passwordMaterial,
        { name: ENCRYPTION_ALGORITHM, length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
    } catch (error) {
      if (error instanceof LocalCryptoError) throw error;
      throw new LocalCryptoError("No fue posible derivar la clave local.");
    }
  }

  async encryptJson<T>(key: CryptoKey, value: T, context: EncryptionContext): Promise<EncryptedPayload> {
    const iv = new Uint8Array(AES_GCM_IV_BYTES);
    this.crypto.getRandomValues(iv);
    try {
      const ciphertext = await this.crypto.subtle.encrypt(
        {
          name: ENCRYPTION_ALGORITHM,
          iv: toArrayBuffer(iv),
          additionalData: toArrayBuffer(toCanonicalAdditionalData(context)),
          tagLength: AES_GCM_TAG_LENGTH,
        },
        key,
        toArrayBuffer(serializeJson(value)),
      );
      return {
        version: LOCAL_CRYPTO_FORMAT_VERSION,
        algorithm: ENCRYPTION_ALGORITHM,
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
      };
    } catch (error) {
      if (error instanceof LocalCryptoError) throw error;
      throw new LocalCryptoError("No fue posible cifrar los datos locales.");
    }
  }

  async decryptJson<T>(key: CryptoKey, payload: unknown, context: EncryptionContext): Promise<T> {
    assertPayload(payload);
    try {
      const plaintext = await this.crypto.subtle.decrypt(
        {
          name: ENCRYPTION_ALGORITHM,
          iv: toArrayBuffer(base64ToBytes(payload.iv)),
          additionalData: toArrayBuffer(toCanonicalAdditionalData(context)),
          tagLength: AES_GCM_TAG_LENGTH,
        },
        key,
        toArrayBuffer(base64ToBytes(payload.ciphertext)),
      );
      return JSON.parse(new TextDecoder().decode(plaintext)) as T;
    } catch (error) {
      if (error instanceof LocalCryptoError) throw error;
      throw new TamperedEncryptedDataError();
    }
  }

  async createLocalCredential(password: string, options: CreateLocalCredentialOptions = {}): Promise<CreatedLocalCredential> {
    assertNonEmptyString(password, "La contraseña");
    const salt = new Uint8Array(SALT_BYTES);
    this.crypto.getRandomValues(salt);
    const derivation: PersistedKeyDerivationParameters = {
      version: LOCAL_CRYPTO_FORMAT_VERSION,
      algorithm: PASSWORD_DERIVATION_ALGORITHM,
      hash: PASSWORD_DERIVATION_HASH,
      iterations: this.passwordIterations,
      salt: bytesToBase64(salt),
    };
    const key = await this.deriveLocalEncryptionKey(password, derivation);
    const verifier = await this.encryptJson(key, verifierValue, verifierContext);
    return {
      record: {
        version: LOCAL_CRYPTO_FORMAT_VERSION,
        derivation,
        verifier,
        createdAt: options.createdAt ?? new Date().toISOString(),
      },
      key,
    };
  }

  async unlockLocalCredential(password: string, credential: unknown): Promise<CryptoKey> {
    assertNonEmptyString(password, "La contraseña");
    assertCredential(credential);
    const key = await this.deriveLocalEncryptionKey(password, credential.derivation);
    await this.verifyLocalCredentialKey(key, credential);
    return key;
  }

  async verifyLocalCredentialKey(key: CryptoKey, credential: unknown): Promise<void> {
    assertCredential(credential);
    try {
      const value = await this.decryptJson<string>(key, credential.verifier, verifierContext);
      if (value !== verifierValue) throw new InvalidPasswordError();
    } catch (error) {
      if (error instanceof InvalidPasswordError) throw error;
      if (error instanceof TamperedEncryptedDataError) throw new InvalidPasswordError();
      throw error;
    }
  }
}

export function createLocalCryptoService(options?: LocalCryptoServiceOptions): LocalCryptoService {
  return new LocalCryptoService(options);
}
