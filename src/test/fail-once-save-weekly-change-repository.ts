import { RepositoryError } from "@/domain/shared/errors";
import type { ScheduleRepository } from "@/domain/schedule/repository";

export type FailOnceSaveWeeklyChangeRepository = {
  repository: ScheduleRepository;
  failNextSave: () => void;
};

export function createFailOnceSaveWeeklyChangeRepository(
  delegate: ScheduleRepository,
): FailOnceSaveWeeklyChangeRepository {
  let shouldFailNextSave = false;

  const repository = new Proxy<ScheduleRepository>(delegate, {
    get(target, property, receiver) {
      if (property === "saveWeeklyChange") {
        return async (...args: Parameters<ScheduleRepository["saveWeeklyChange"]>): ReturnType<ScheduleRepository["saveWeeklyChange"]> => {
          if (shouldFailNextSave) {
            shouldFailNextSave = false;
            throw new RepositoryError(
              "saveWeeklyChange",
              new Error("Controlled saveWeeklyChange failure"),
            );
          }

          return target.saveWeeklyChange(...args);
        };
      }

      const value = Reflect.get(target, property, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });

  return {
    repository,
    failNextSave: () => {
      shouldFailNextSave = true;
    },
  };
}
