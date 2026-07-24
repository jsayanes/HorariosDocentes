import { ValidationError } from "@/domain/shared/errors";
import type { Brand } from "@/domain/shared/branded-id";
import { err, ok, type Result } from "@/domain/shared/result";

export type LocalTime = Brand<string, "LocalTime">;

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseLocalTime(
  value: string,
): Result<LocalTime, ValidationError> {
  const normalized = value.trim();
  if (!LOCAL_TIME_PATTERN.test(normalized)) {
    return err(
      new ValidationError("La hora debe tener formato HH:mm y ser válida.", {
        value,
      }),
    );
  }
  return ok(normalized as LocalTime);
}

export function localTimeToMinutes(value: LocalTime): number {
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(3, 5));
  return hours * 60 + minutes;
}
