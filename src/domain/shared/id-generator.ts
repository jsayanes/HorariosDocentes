export interface IdGenerator<TId extends string> {
  generate(): TId;
}
