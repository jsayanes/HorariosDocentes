import { describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { LocationId } from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";

export type ScheduleRepositoryContractOptions = {
  name: string;
  createRepository: () => ScheduleRepository | Promise<ScheduleRepository>;
  weekWithChanges: WeekStart;
};

/**
 * Suite reutilizable. Los futuros adaptadores Dexie y Supabase deben ejecutar
 * exactamente este contrato, además de sus pruebas de infraestructura.
 */
export function scheduleRepositoryContract({
  name,
  createRepository,
  weekWithChanges,
}: ScheduleRepositoryContractOptions): void {
  describe(`contrato ScheduleRepository: ${name}`, () => {
    it("aísla snapshots de las mutaciones del consumidor", async () => {
      const repository = await createRepository();
      const first = await repository.getSnapshot();
      const originalName = first.locations[0].name;
      first.locations[0].name = "Mutado desde afuera";
      expect((await repository.getSnapshot()).locations[0].name).toBe(originalName);
    });

    it("aplica semántica de upsert y delete por id", async () => {
      const repository = await createRepository();
      const value = {
        id: brandId<LocationId>("contract-location"),
        name: "Contrato",
        createdAt: "2026-07-24T12:00:00.000Z",
        updatedAt: "2026-07-24T12:00:00.000Z",
      };
      await repository.saveLocation(value);
      await repository.saveLocation({ ...value, name: "Contrato actualizado" });
      expect((await repository.findLocation(value.id))?.name).toBe("Contrato actualizado");
      await repository.deleteLocation(value.id);
      expect(await repository.findLocation(value.id)).toBeNull();
    });

    it("filtra cambios por semana y restaura solo la seleccionada", async () => {
      const repository = await createRepository();
      expect((await repository.listWeeklyChanges(weekWithChanges)).length).toBeGreaterThan(0);
      const baseBefore = await repository.listBaseClasses();
      await repository.deleteWeekChanges(weekWithChanges);
      expect(await repository.listWeeklyChanges(weekWithChanges)).toHaveLength(0);
      expect(await repository.listBaseClasses()).toEqual(baseBefore);
    });

    it("reset reemplaza el estado usando una copia", async () => {
      const repository = await createRepository();
      const snapshot = await repository.getSnapshot();
      snapshot.baseClasses = [];
      await repository.reset(snapshot);
      snapshot.locations = [];
      expect(await repository.listBaseClasses()).toHaveLength(0);
      expect((await repository.listLocations()).length).toBeGreaterThan(0);
    });
  });
}
