// @vitest-environment jsdom

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));

import { BaseSchedule } from "./base-schedule";

async function renderBaseSchedule(snapshot = createInitialScheduleSnapshot()) {
  const harness = createScheduleTestApplication(snapshot);
  runtime.application = harness.application;
  render(<PrototypeDataProvider><BaseSchedule /></PrototypeDataProvider>);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return { ...harness, user: userEvent.setup() };
}

describe("BaseSchedule", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("informa el horario base vacío y ofrece una única acción para crear la primera clase", async () => {
    const empty = createInitialScheduleSnapshot(); empty.baseClasses = [];
    await renderBaseSchedule(empty);
    expect(screen.getByRole("heading", { name: "Horario base" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Agregar clase base" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Agregar clase base" })).toBeEnabled();
    expect(screen.getByText("0 clases habituales")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Todavía no hay clases en el horario base. Agregá la primera clase para empezar.");
    expect(screen.getByLabelText("Grilla semanal, desplazable horizontalmente")).toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });

  it("crea una clase, conserva el diálogo ante solapamiento y permite corregir", async () => {
    const { user, repository } = await renderBaseSchedule();
    const before = await repository.listBaseClasses();
    await user.click(screen.getByRole("button", { name: "Agregar clase base" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar clase base" });
    expect(within(dialog).getByLabelText("Año lectivo")).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText("Día"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja horaria"), "franja-01");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));
    expect(await repository.listBaseClasses()).toEqual(before);
    expect(screen.getByRole("dialog", { name: "Agregar clase base" })).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase.");
    await user.selectOptions(within(dialog).getByLabelText("Día"), "sunday");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Nueva clase");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));
    expect(await repository.listBaseClasses()).toHaveLength(before.length + 1);
    expect(screen.queryByRole("dialog", { name: "Agregar clase base" })).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Clase base guardada.");
  });

  it("edita una clase sin cambiar su id y admite color heredado", async () => {
    const { user, repository } = await renderBaseSchedule();
    const card = screen.getAllByRole("article", { name: "1.º BD, Matemática, Liceo N.º 12 Dr. Luis Batlle. Horario base" })[0];
    await user.click(within(card).getByRole("button", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar clase base" });
    const original = await repository.findBaseClass("clase-01" as never);
    expect(within(dialog).getByLabelText("Día")).toHaveValue(original?.dayOfWeek);
    await user.click(within(dialog).getByRole("button", { name: "Usar color heredado" }));
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Editada");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));
    expect((await repository.findBaseClass("clase-01" as never))?.id).toBe(original?.id);
  });

  it("mantiene la edición abierta ante un conflicto y permite corregirla a una franja adyacente", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) => {
      if (slot.id === "franja-01") {
        return { ...slot, startTime: validTime("08:00"), endTime: validTime("09:00") };
      }
      if (slot.id === "franja-02") {
        return { ...slot, startTime: validTime("09:00"), endTime: validTime("10:30") };
      }
      if (slot.id === "franja-03") {
        return { ...slot, startTime: validTime("11:00"), endTime: validTime("12:00") };
      }
      return slot;
    });
    snapshot.baseClasses = snapshot.baseClasses
      .filter((item) => item.id === "clase-01" || item.id === "clase-02")
      .map((item) => item.id === "clase-01" ? { ...item, timeSlotId: snapshot.timeSlots[2].id } : item);
    const { user, repository } = await renderBaseSchedule(snapshot);
    const original = await repository.findBaseClass("clase-01" as never);
    const other = await repository.findBaseClass("clase-02" as never);
    const before = await repository.listBaseClasses();
    const card = screen.getByRole("article", { name: "1.º BD, Matemática, Liceo N.º 12 Dr. Luis Batlle. Horario base" });

    await user.click(within(card).getByRole("button", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar clase base" });
    await user.selectOptions(within(dialog).getByLabelText("Día"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja horaria"), "franja-02");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Edición conflictiva");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));

    expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase.");
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Editar clase base" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Franja horaria")).toHaveValue("franja-02");
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue("Edición conflictiva");
    expect(await repository.listBaseClasses()).toEqual(before);
    expect(await repository.findBaseClass("clase-01" as never)).toEqual(original);
    expect(await repository.findBaseClass("clase-02" as never)).toEqual(other);
    expect(await repository.listBaseClasses()).toHaveLength(2);

    await user.selectOptions(within(dialog).getByLabelText("Franja horaria"), "franja-01");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));

    expect(screen.queryByRole("dialog", { name: "Editar clase base" })).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Clase base guardada.");
    expect(await repository.findBaseClass("clase-01" as never)).toMatchObject({
      id: original?.id,
      timeSlotId: snapshot.timeSlots[0].id,
      notes: "Edición conflictiva",
    });
    expect(await repository.findBaseClass("clase-02" as never)).toEqual(other);
    expect(await repository.listBaseClasses()).toHaveLength(2);
  });

  it("confirma eliminación y conserva otras clases", async () => {
    const { user, repository } = await renderBaseSchedule();
    const card = screen.getAllByRole("article", { name: "1.º BD, Matemática, Liceo N.º 12 Dr. Luis Batlle. Horario base" })[0];
    await user.click(within(card).getByRole("button", { name: "Eliminar" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Eliminar clase base?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(await repository.findBaseClass("clase-01" as never)).not.toBeNull();
  });

  it("elimina sólo la clase confirmada y actualiza la grilla", async () => {
    const { user, repository } = await renderBaseSchedule();
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    if (!card) throw new Error("No se encontró la clase a eliminar.");
    await user.click(within(card).getByRole("button", { name: "Eliminar" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Eliminar clase base?" });
    await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));
    expect(await repository.findBaseClass("clase-02" as never)).toBeNull();
    expect(toast.success).toHaveBeenCalledWith("Clase eliminada del horario base.");
  });

  it("mantiene abierto el formulario cuando el grupo no tiene referencias completas", async () => {
    const invalid = createInitialScheduleSnapshot();
    invalid.baseClasses = [];
    invalid.groups[0] = { ...invalid.groups[0], subjectId: undefined };
    const { user, repository } = await renderBaseSchedule(invalid);
    await user.click(screen.getByRole("button", { name: "Agregar clase base" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar clase base" });
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));
    expect(toast.error).toHaveBeenCalledWith("El grupo debe tener materia e institución.");
    expect(screen.getByRole("dialog", { name: "Agregar clase base" })).toBeInTheDocument();
    expect(await repository.listBaseClasses()).toEqual([]);
  });
});

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}
