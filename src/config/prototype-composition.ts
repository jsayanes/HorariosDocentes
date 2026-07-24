import { ScheduleApplication } from "@/application/schedule";
import { SystemClock } from "@/domain/shared/clock";
import type {
  BaseClassId,
  WeeklyChangeId,
} from "@/domain/schedule/types";
import { CryptoIdGenerator } from "@/infrastructure/memory/crypto-id-generator";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

const memoryRepository = new MemoryScheduleRepository(
  createInitialScheduleSnapshot(),
);

export const scheduleApplication = new ScheduleApplication({
  repository: memoryRepository,
  clock: new SystemClock(),
  baseClassIds: new CryptoIdGenerator<BaseClassId>(),
  weeklyChangeIds: new CryptoIdGenerator<WeeklyChangeId>(),
  catalogIds: {
    generate: () => crypto.randomUUID(),
  },
  failureSimulator: {
    failNextRestore: () => memoryRepository.failNext("restore"),
  },
});
