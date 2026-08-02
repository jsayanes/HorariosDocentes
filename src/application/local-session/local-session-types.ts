export type LocalProtectionState = "unprotected" | "transitioning" | "protected";

/** DTO de aplicación: contiene el verifier persistible, nunca una CryptoKey. */
export type LocalCredential = {
  version: 1;
  derivation: {
    version: 1;
    algorithm: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string;
  };
  verifier: {
    version: 1;
    algorithm: "AES-GCM";
    iv: string;
    ciphertext: string;
  };
  createdAt: string;
};

export type LocalProtectionMetadata = {
  state: LocalProtectionState;
  encryptedSchemaVersion: number | null;
};

export type LocalSessionStatus =
  | { status: "unprotected" }
  | { status: "locked" }
  | { status: "unlocking" }
  | { status: "protecting" }
  | { status: "unlocked" }
  | { status: "error"; error: Error };
