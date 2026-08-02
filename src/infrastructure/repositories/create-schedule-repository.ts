import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { PersistenceMode } from "@/domain/schedule/types";
import { CloudScheduleRepository } from "@/infrastructure/supabase/cloud-schedule-repository";
import { createBrowserSupabaseClient } from "@/infrastructure/supabase/supabase-client";

export type ScheduleRepositoryFactoryDependencies = {
  createLocalRepository: () => Promise<ScheduleRepository>;
  createCloudRepository?: () => ScheduleRepository;
};

/**
 * Selecciona un adaptador en la frontera de infraestructura. Las capas de
 * aplicación y presentación sólo reciben ScheduleRepository.
 */
export async function createScheduleRepository(
  mode: Exclude<PersistenceMode, "memory">,
  dependencies: ScheduleRepositoryFactoryDependencies,
): Promise<ScheduleRepository> {
  if (mode === "local") return dependencies.createLocalRepository();
  return (dependencies.createCloudRepository ?? defaultCloudRepository)();
}

function defaultCloudRepository(): ScheduleRepository {
  return new CloudScheduleRepository(createBrowserSupabaseClient());
}
