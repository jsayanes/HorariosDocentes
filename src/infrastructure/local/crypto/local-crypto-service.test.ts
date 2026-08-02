import { describe, expect, it } from "vitest";

import {
  InvalidCryptoInputError,
  InvalidPasswordError,
  TamperedEncryptedDataError,
  UnsupportedCryptoFormatError,
} from "./local-crypto-errors";
import {
  AES_GCM_IV_BYTES,
  createLocalCryptoService,
  getCanonicalAdditionalData,
} from "./local-crypto-service";
import type { EncryptionContext } from "./local-crypto-types";

const service = createLocalCryptoService({ passwordIterations: 1_000 });
const password = "clave de prueba aislada";
const createdAt = "2026-07-25T12:00:00.000Z";
const context: EncryptionContext = {
  scope: "schedule-record",
  recordType: "subjects",
  recordId: "subject-01",
  schemaVersion: 1,
};

function alterBase64(value: string): string {
  return `${value[0] === "A" ? "B" : "A"}${value.slice(1)}`;
}

describe("LocalCryptoService", () => {
  it("crea una credencial sin contraseña ni clave persistibles", async () => {
    const created = await service.createLocalCredential(password, { createdAt });

    expect(created.record).toMatchObject({
      version: 1,
      derivation: { version: 1, algorithm: "PBKDF2", hash: "SHA-256", iterations: 1_000 },
      verifier: { version: 1, algorithm: "AES-GCM" },
      createdAt,
    });
    expect(JSON.stringify(created.record)).not.toContain(password);
    expect("key" in created.record).toBe(false);
    expect(created.key.extractable).toBe(false);
    expect(created.key.usages).toEqual(["encrypt", "decrypt"]);
    expect(JSON.stringify(created.key)).not.toContain(password);
  });

  it("genera salts y verificadores distintos para la misma contraseña", async () => {
    const first = await service.createLocalCredential(password, { createdAt });
    const second = await service.createLocalCredential(password, { createdAt });

    expect(first.record.derivation.salt).not.toBe(second.record.derivation.salt);
    expect(first.record.verifier).not.toEqual(second.record.verifier);
    await expect(service.unlockLocalCredential(password, first.record)).resolves.toBeInstanceOf(CryptoKey);
    await expect(service.unlockLocalCredential(password, second.record)).resolves.toBeInstanceOf(CryptoKey);
  });

  it("desbloquea la credencial correcta y rechaza exportar la clave", async () => {
    const created = await service.createLocalCredential(password, { createdAt });
    const key = await service.unlockLocalCredential(password, created.record);

    expect(key.extractable).toBe(false);
    await expect(globalThis.crypto.subtle.exportKey("raw", key)).rejects.toBeInstanceOf(DOMException);
  });

  it("normaliza contraseña incorrecta sin devolver material de clave", async () => {
    const created = await service.createLocalCredential(password, { createdAt });
    let received: unknown;

    try {
      await service.unlockLocalCredential("otra clave de prueba", created.record);
    } catch (error) {
      received = error;
    }

    expect(received).toBeInstanceOf(InvalidPasswordError);
    expect(received).not.toHaveProperty("key");
    expect(created.record).toEqual(created.record);
  });

  it("rechaza contraseña vacía y parámetros de derivación inválidos", async () => {
    await expect(service.createLocalCredential("", { createdAt })).rejects.toBeInstanceOf(InvalidCryptoInputError);
    await expect(service.deriveLocalEncryptionKey(password, {
      version: 1,
      algorithm: "PBKDF2",
      hash: "SHA-256",
      iterations: 0,
      salt: "AAAAAAAAAAAAAAAAAAAAAA==",
    })).rejects.toBeInstanceOf(InvalidCryptoInputError);
  });

  it("cifra y descifra valores JSON con Unicode", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const values: unknown[] = [
      { institución: "Liceo Ñandú", notas: ["mañana", "🎓"] },
      ["áéíóú", 3],
      "texto con tildes: programación",
      true,
      42,
      null,
    ];

    for (const value of values) {
      const encrypted = await service.encryptJson(key, value, context);
      await expect(service.decryptJson(key, encrypted, context)).resolves.toEqual(value);
    }
  });

  it("rechaza valores raíz no serializables", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const circular: { self?: unknown } = {};
    circular.self = circular;
    await expect(service.encryptJson(key, undefined, context)).rejects.toBeInstanceOf(InvalidCryptoInputError);
    await expect(service.encryptJson(key, circular, context)).rejects.toBeInstanceOf(InvalidCryptoInputError);
  });

  it("genera IV nuevo por cifrado y ambos payloads descifran", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const first = await service.encryptJson(key, { value: "igual" }, context);
    const second = await service.encryptJson(key, { value: "igual" }, context);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(atob(first.iv)).toHaveLength(AES_GCM_IV_BYTES);
    await expect(service.decryptJson(key, first, context)).resolves.toEqual({ value: "igual" });
    await expect(service.decryptJson(key, second, context)).resolves.toEqual({ value: "igual" });
  });

  it("detecta ciphertext e IV manipulados sin devolver plaintext", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const encrypted = await service.encryptJson(key, { secret: "interno" }, context);

    await expect(service.decryptJson(key, { ...encrypted, ciphertext: alterBase64(encrypted.ciphertext) }, context))
      .rejects.toBeInstanceOf(TamperedEncryptedDataError);
    await expect(service.decryptJson(key, { ...encrypted, iv: alterBase64(encrypted.iv) }, context))
      .rejects.toBeInstanceOf(TamperedEncryptedDataError);
  });

  it("detecta contextos autenticados diferentes", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const encrypted = await service.encryptJson(key, { value: "protegido" }, context);

    await expect(service.decryptJson(key, encrypted, { ...context, recordId: "subject-02" }))
      .rejects.toBeInstanceOf(TamperedEncryptedDataError);
    await expect(service.decryptJson(key, encrypted, { ...context, recordType: "institutions" }))
      .rejects.toBeInstanceOf(TamperedEncryptedDataError);
    await expect(service.decryptJson(key, encrypted, { ...context, schemaVersion: 2 }))
      .rejects.toBeInstanceOf(TamperedEncryptedDataError);
  });

  it("rechaza formatos, algoritmos y Base64 incompatibles", async () => {
    const { key } = await service.createLocalCredential(password, { createdAt });
    const encrypted = await service.encryptJson(key, "dato", context);

    await expect(service.decryptJson(key, { ...encrypted, version: 2 }, context))
      .rejects.toBeInstanceOf(UnsupportedCryptoFormatError);
    await expect(service.decryptJson(key, { ...encrypted, algorithm: "AES-CBC" }, context))
      .rejects.toBeInstanceOf(UnsupportedCryptoFormatError);
    await expect(service.decryptJson(key, { ...encrypted, ciphertext: "no-base64" }, context))
      .rejects.toBeInstanceOf(InvalidCryptoInputError);
  });

  it("construye additionalData canónica, determinista y sin colisiones triviales", () => {
    const first = getCanonicalAdditionalData(context);
    const second = getCanonicalAdditionalData({
      recordId: "subject-01",
      schemaVersion: 1,
      recordType: "subjects",
      scope: "schedule-record",
    });
    const distinct = getCanonicalAdditionalData({ ...context, recordId: "subject|01" });

    expect(first).toEqual(second);
    expect(new TextDecoder().decode(first)).not.toBe(new TextDecoder().decode(distinct));
    expect(() => getCanonicalAdditionalData({ ...context, scope: "" })).toThrow(InvalidCryptoInputError);
  });

  it("normaliza formatos de credencial incompatibles", async () => {
    const created = await service.createLocalCredential(password, { createdAt });
    await expect(service.unlockLocalCredential(password, { ...created.record, version: 2 }))
      .rejects.toBeInstanceOf(UnsupportedCryptoFormatError);
    await expect(service.unlockLocalCredential(password, { ...created.record, verifier: { ...created.record.verifier, iv: "invalido" } }))
      .rejects.toBeInstanceOf(InvalidCryptoInputError);
  });
});
