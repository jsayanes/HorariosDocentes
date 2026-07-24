import type { OverlapConflict } from "@/domain/schedule/overlap";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "REFERENCE_CONFLICT"
  | "SCHEDULE_OVERLAP"
  | "REPOSITORY_ERROR";

export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>) {
    super("VALIDATION_ERROR", message, details);
  }
}

export class NotFoundError extends DomainError {
  constructor(entity: string, id: string) {
    super("NOT_FOUND", `${entity} no encontrado.`, { entity, id });
  }
}

export class ConflictError extends DomainError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>) {
    super("REFERENCE_CONFLICT", message, details);
  }
}

export class ScheduleOverlapError extends DomainError {
  constructor(public readonly conflict: OverlapConflict) {
    super("SCHEDULE_OVERLAP", "El horario se superpone con otra clase.", {
      conflictingClassId: conflict.conflictingClassId,
      dayOfWeek: conflict.dayOfWeek,
    });
  }
}

export class RepositoryError extends DomainError {
  constructor(operation: string, cause?: unknown) {
    super("REPOSITORY_ERROR", `Falló la operación de repository: ${operation}.`, {
      operation,
      cause: cause instanceof Error ? cause.message : String(cause ?? ""),
    });
  }
}
