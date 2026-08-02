import type { LocalSessionCryptoPort } from "@/application/local-session/local-session-ports";
import type { LocalCredential } from "@/application/local-session/local-session-types";

import { LocalCryptoService } from "./local-crypto-service";

export type LocalSessionCryptoAdapterOptions = {
  now?: () => string;
};

export class LocalSessionCryptoAdapter implements LocalSessionCryptoPort {
  constructor(
    private readonly crypto: LocalCryptoService,
    private readonly options: LocalSessionCryptoAdapterOptions = {},
  ) {}

  async createCredential(password: string): Promise<{ credential: LocalCredential; key: CryptoKey }> {
    const created = await this.crypto.createLocalCredential(password, { createdAt: this.options.now?.() });
    return { credential: created.record, key: created.key };
  }

  unlockCredential(password: string, credential: LocalCredential): Promise<CryptoKey> {
    return this.crypto.unlockLocalCredential(password, credential);
  }
}
