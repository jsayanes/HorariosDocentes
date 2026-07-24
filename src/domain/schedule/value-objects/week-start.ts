import { ValidationError } from "@/domain/shared/errors";
import type { Brand } from "@/domain/shared/branded-id";
import { err, ok, type Result } from "@/domain/shared/result";

export type WeekStart = Brand<string, "WeekStart">;

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_IN_MS = 86_400_000;

function parseUtcDate(value: string): Date | null {
  if (!DATE_KEY_PATTERN.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function weekStartFromDate(date: Date): WeekStart {
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const day = utc.getUTCDay();
  const difference = day === 0 ? -6 : 1 - day;
  return new Date(utc.getTime() + difference * DAY_IN_MS)
    .toISOString()
    .slice(0, 10) as WeekStart;
}

export function normalizeWeekStart(
  value: string,
): Result<WeekStart, ValidationError> {
  const date = parseUtcDate(value);
  if (!date) {
    return err(new ValidationError("La semana debe ser una fecha válida.", { value }));
  }
  const day = date.getUTCDay();
  const difference = day === 0 ? -6 : 1 - day;
  return ok(
    new Date(date.getTime() + difference * DAY_IN_MS)
      .toISOString()
      .slice(0, 10) as WeekStart,
  );
}

export function addWeeksToWeekStart(
  value: WeekStart,
  amount: number,
): WeekStart {
  const date = parseUtcDate(value);
  if (!date) {
    throw new ValidationError("WeekStart inválido en una invariante.", { value });
  }
  return new Date(date.getTime() + amount * 7 * DAY_IN_MS)
    .toISOString()
    .slice(0, 10) as WeekStart;
}
