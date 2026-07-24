import { brandId, type Brand } from "@/domain/shared/branded-id";
import type { IdGenerator } from "@/domain/shared/id-generator";

export class CryptoIdGenerator<
  TId extends Brand<string, string>,
> implements IdGenerator<TId> {
  generate(): TId {
    return brandId<TId>(crypto.randomUUID());
  }
}
