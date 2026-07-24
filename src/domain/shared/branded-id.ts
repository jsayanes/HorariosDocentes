export type Brand<Value, Name extends string> = Value & {
  readonly __brand: Name;
};

export function brandId<Id extends Brand<string, string>>(value: string): Id {
  return value as Id;
}
