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
    super("REPOSITORY_ERROR", repositoryMessage(operation), {
      operation,
      cause: cause instanceof Error ? cause.message : String(cause ?? ""),
    });
  }
}

function repositoryMessage(operation: string): string {
  if (/^(get|list|find)/.test(operation)) {
    return "No pudimos cargar la información. Probá nuevamente.";
  }
  if (/^(save|create|update|move|resize|replace)/.test(operation)) {
    return "No pudimos guardar los cambios. Probá nuevamente.";
  }
  if (/^(delete|restore|reset)/.test(operation)) {
    return "No pudimos completar la operación. Probá nuevamente.";
  }
  return "No pudimos acceder a los datos. Probá nuevamente.";
}
