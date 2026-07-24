import {
  RepositoryError,
  type DomainError,
} from "@/domain/shared/errors";
import { err, type Result } from "@/domain/shared/result";

export async function executeRepositoryOperation<T>(
  operation: string,
  callback: () => Promise<Result<T, DomainError>>,
): Promise<Result<T, DomainError>> {
  try {
    return await callback();
  } catch (cause) {
    return err(
      cause instanceof RepositoryError
        ? cause
        : new RepositoryError(operation, cause),
    );
  }
}
