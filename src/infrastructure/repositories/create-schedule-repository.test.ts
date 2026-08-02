import { describe, expect, it, vi } from "vitest";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleRepository } from "./create-schedule-repository";

describe("createScheduleRepository", () => {
  it("selecciona local sin construir cloud", async () => {
    const repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const createLocalRepository = vi.fn(async () => repository);
    const createCloudRepository = vi.fn(() => repository);

    await expect(createScheduleRepository("local", { createLocalRepository, createCloudRepository })).resolves.toBe(repository);
    expect(createLocalRepository).toHaveBeenCalledOnce();
    expect(createCloudRepository).not.toHaveBeenCalled();
  });

  it("selecciona cloud sin abrir el almacenamiento local", async () => {
    const repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const createLocalRepository = vi.fn(async () => repository);
    const createCloudRepository = vi.fn(() => repository);

    await expect(createScheduleRepository("cloud", { createLocalRepository, createCloudRepository })).resolves.toBe(repository);
    expect(createCloudRepository).toHaveBeenCalledOnce();
    expect(createLocalRepository).not.toHaveBeenCalled();
  });
});
