import type {
  LocalSessionCredentialPort,
  LocalSessionMetadataPort,
  LocalSessionTransitionPort,
} from "@/application/local-session/local-session-ports";
import type { LocalCredential, LocalProtectionMetadata } from "@/application/local-session/local-session-types";
import { LocalProtectionTransition } from "@/infrastructure/local/crypto/local-protection-transition";

import { ScheduleDatabase } from "./schedule-database";

export class DexieLocalSessionStorageAdapter implements LocalSessionMetadataPort, LocalSessionCredentialPort {
  constructor(private readonly database: ScheduleDatabase) {}

  async getProtectionMetadata(): Promise<LocalProtectionMetadata | null> {
    const metadata = await this.database.localProtectionMetadata.get("local-protection");
    if (!metadata) return null;
    return { state: metadata.state, encryptedSchemaVersion: metadata.encryptedSchemaVersion };
  }

  async getPrimaryCredential(): Promise<LocalCredential | null> {
    const credential = await this.database.localCredentials.get("primary");
    if (!credential) return null;
    return {
      version: credential.version,
      derivation: credential.derivation,
      verifier: credential.verifier,
      createdAt: credential.createdAt,
    };
  }

  async savePrimaryCredential(credential: LocalCredential): Promise<void> {
    await this.database.localCredentials.put({ id: "primary", ...credential });
  }
}

export class DexieLocalProtectionTransitionAdapter implements LocalSessionTransitionPort {
  constructor(
    private readonly database: ScheduleDatabase,
    private readonly transition: LocalProtectionTransition,
  ) {}

  protect(credential: LocalCredential, key: CryptoKey): Promise<void> {
    return this.transition.protectExistingDatabase(this.database, { id: "primary", ...credential }, key);
  }
}
