import type { DomainError } from "@/domain/shared/errors";
import { type Result } from "@/domain/shared/result";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  AcademicYearId,
  EffectiveWeek,
} from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";

import { executeRepositoryOperation } from "./shared";

export function getEffectiveWeek(
  repository: ScheduleRepository,
  weekStart: WeekStart,
  academicYearId?: AcademicYearId,
): Promise<Result<EffectiveWeek, DomainError>> {
  return executeRepositoryOperation("getEffectiveWeek", async () =>
    buildEffectiveWeek(
      await repository.getSnapshot(),
      weekStart,
      academicYearId,
    ),
  );
}
