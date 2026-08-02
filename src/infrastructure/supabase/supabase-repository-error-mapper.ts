import { RepositoryError } from "@/domain/shared/errors";

export type SupabaseRepositoryFailure = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

const knownCodes = new Set(["23503", "23505", "23514", "42501", "PGRST301"]);

function failureCode(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || !("code" in value)) return undefined;
  const { code } = value as { code?: unknown };
  return typeof code === "string" ? code : undefined;
}

/**
 * Mantiene fuera de dominio los detalles de PostgREST/PostgreSQL. La causa se
 * registra sólo como categoría estable, sin SQL, JWT ni datos de credenciales.
 */
export function mapSupabaseRepositoryError(operation: string, error: unknown): RepositoryError {
  const code = failureCode(error);
  const category = code && knownCodes.has(code)
    ? code
    : "SUPABASE_REQUEST_FAILED";
  return new RepositoryError(operation, new Error(category));
}
