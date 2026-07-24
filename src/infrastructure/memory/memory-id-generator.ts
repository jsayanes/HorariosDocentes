import type { IdGenerator } from "@/domain/shared/id-generator";
import { ValidationError } from "@/domain/shared/errors";

export class MemoryIdGenerator<TId extends string> implements IdGenerator<TId> {
  private index = 0;

  constructor(private readonly values: readonly TId[]) {}

  generate(): TId {
    const value = this.values[this.index];
    if (!value) {
      throw new ValidationError("No quedan IDs deterministas configurados.");
    }
    this.index += 1;
    return value;
  }
}
