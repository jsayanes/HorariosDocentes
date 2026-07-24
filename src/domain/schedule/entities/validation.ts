import { ValidationError } from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";

import { normalizeColor } from "../colors";

export function validateRequiredName(
  value: string,
  field = "nombre",
): Result<string, ValidationError> {
  const normalized = value.trim();
  return normalized
    ? ok(normalized)
    : err(new ValidationError(`El ${field} es obligatorio.`, { field }));
}

export function validateOptionalColor(
  value?: string,
): Result<string | undefined, ValidationError> {
  if (!value) return ok(undefined);
  const normalized = normalizeColor(value);
  return normalized
    ? ok(normalized)
    : err(new ValidationError("El color debe tener formato hexadecimal #RRGGBB."));
}
