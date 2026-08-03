import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { ScheduleSnapshot } from "@/domain/schedule/types";

export type LocalScheduleMigrationSummary = {
  academicYears: number;
  locations: number;
  institutions: number;
  subjects: number;
  groups: number;
  timeSlots: number;
  baseClasses: number;
  weeklyChanges: number;
};

export function summarizeSchedule(snapshot: ScheduleSnapshot): LocalScheduleMigrationSummary {
  return {
    academicYears: snapshot.academicYears.length,
    locations: snapshot.locations.length,
    institutions: snapshot.institutions.length,
    subjects: snapshot.subjects.length,
    groups: snapshot.groups.length,
    timeSlots: snapshot.timeSlots.length,
    baseClasses: snapshot.baseClasses.length,
    weeklyChanges: snapshot.weeklyChanges.length,
  };
}

/** Copia el horario completo mediante el reset transaccional del repository cloud. */
export async function migrateLocalSchedule(
  source: Pick<ScheduleRepository, "getSnapshot" | "getScheduleGridSettings">,
  target: Pick<ScheduleRepository, "reset" | "saveScheduleGridSettings" | "getSnapshot">,
): Promise<LocalScheduleMigrationSummary> {
  const [snapshot, settings] = await Promise.all([source.getSnapshot(), source.getScheduleGridSettings()]);
  await target.reset(snapshot);
  await target.saveScheduleGridSettings(settings);
  const summary = summarizeSchedule(snapshot);
  if (JSON.stringify(summary) !== JSON.stringify(summarizeSchedule(await target.getSnapshot()))) {
    throw new Error("La copia cloud no coincide con el horario local.");
  }
  return summary;
}
