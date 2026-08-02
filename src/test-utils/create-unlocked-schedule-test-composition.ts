import type { ScheduleApplication } from "@/application/schedule";
import type { LocalSessionStatus } from "@/application/local-session/local-session-types";
import type { ClientScheduleComposition, ClientScheduleSession } from "@/config/client-schedule-composition";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { ScheduleSnapshot } from "@/domain/schedule/types";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";

type TestCompositionOptions = {
  snapshot?: ScheduleSnapshot;
  repository?: ScheduleRepository;
  application?: ScheduleApplication;
};

class UnlockedTestSession implements ClientScheduleSession {
  getStatus(): LocalSessionStatus {
    return { status: "unlocked" };
  }

  async createProtection(): Promise<void> {}

  async unlock(): Promise<void> {}

  lock(): void {}
}

/** Crea una composición aislada por invocación para pruebas de presentación. */
export function createUnlockedScheduleTestComposition(options: TestCompositionOptions = {}) {
  const harness = options.application && options.repository
    ? { application: options.application, repository: options.repository }
    : createScheduleTestApplication(options.snapshot ?? createInitialScheduleSnapshot(), { repository: options.repository });
  const composition: ClientScheduleComposition = {
    session: new UnlockedTestSession(),
    activate: async () => harness.repository,
    application: harness.application,
  };

  return {
    ...harness,
    composition,
    compositionFactory: async (): Promise<ClientScheduleComposition> => composition,
  };
}
