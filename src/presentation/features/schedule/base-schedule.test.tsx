// @vitest-environment jsdom

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";
import { shiftLocalTime } from "@/domain/schedule/time-utils";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: navigation.replace }) }));

import { BaseSchedule } from "./base-schedule";

async function renderBaseSchedule(snapshot = createInitialScheduleSnapshot()) {
  const harness = createScheduleTestApplication(snapshot);
  runtime.application = harness.application;
  runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
  render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><BaseSchedule /></PrototypeDataProvider>);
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

  it("permite incluir sábado en la grilla del horario base y conserva la preferencia", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.map((value) =>
      value.id === "clase-02" ? { ...value, dayOfWeek: "saturday" } : value,
    );
    const { user, repository } = await renderBaseSchedule(snapshot);

    expect(screen.queryByText("Sábado")).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Mostrar sábado" }));

    expect(screen.getByText("Sábado")).toBeInTheDocument();
    expect(await repository.getScheduleGridSettings()).toEqual({
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
    });
    expect(toast.success).toHaveBeenCalledWith("Sábado visible en el horario base.");

    await user.click(screen.getByRole("checkbox", { name: "Mostrar domingo" }));
    expect(screen.getByText("Domingo")).toBeInTheDocument();
    expect(await repository.getScheduleGridSettings()).toEqual({
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    });

    await user.click(screen.getByRole("button", { name: "Ocultar ambos" }));
    expect(screen.queryByText("Sábado")).not.toBeInTheDocument();
    expect(screen.queryByText("Domingo")).not.toBeInTheDocument();
    expect(await repository.getScheduleGridSettings()).toEqual({
      activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    });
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
    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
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

    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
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
    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Eliminar clase base?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(await repository.findBaseClass("clase-01" as never)).not.toBeNull();
  });

  it("elimina sólo la clase confirmada y actualiza la grilla", async () => {
    const { user, repository } = await renderBaseSchedule();
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    if (!card) throw new Error("No se encontró la clase a eliminar.");
    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Eliminar clase base?" });
    await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));
    expect(await repository.findBaseClass("clase-02" as never)).toBeNull();
    expect(toast.success).toHaveBeenCalledWith("Clase eliminada del horario base.");
  });

  it("elimina también los cambios semanales de la clase confirmada", async () => {
    const { user, repository } = await renderBaseSchedule();
    const beforeChanges = await repository.listWeeklyChanges();
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    if (!card) throw new Error("No se encontró la clase con cambios semanales.");

    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Eliminar clase base?" });
    expect(dialog).toHaveTextContent("También se eliminarán los cambios semanales asociados a esta clase.");
    await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));

    expect(await repository.findBaseClass("clase-01" as never)).toBeNull();
    expect(await repository.listWeeklyChanges()).toEqual(
      beforeChanges.filter((value) => value.type === "extra" || value.baseClassId !== "clase-01"),
    );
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

  it("duplica una tarjeta como borrador y exige elegir un horario libre", async () => {
    const { user, repository } = await renderBaseSchedule();
    const before = await repository.listBaseClasses();
    const source = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    if (!source) throw new Error("No se encontró la clase a duplicar.");
    await user.click(within(source).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Duplicar clase base" });
    expect(within(dialog).getByLabelText("Grupo")).toHaveValue("grupo-02");
    await user.selectOptions(within(dialog).getByLabelText("Día"), "sunday");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));
    const after = await repository.listBaseClasses();
    expect(after).toHaveLength(before.length + 1);
    expect(after.filter((item) => item.groupId === "grupo-02")).toHaveLength(
      before.filter((item) => item.groupId === "grupo-02").length + 1,
    );
    expect(await repository.findBaseClass("clase-02" as never)).toEqual(
      before.find((item) => item.id === "clase-02"),
    );
  });

  it("extiende una tarjeta diez minutos desde el asa inferior y conserva su identidad", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    const { user, repository } = await renderBaseSchedule(snapshot);
    const before = await repository.findBaseClass("clase-01" as never);
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    if (!card || !before) throw new Error("No se encontró la clase a redimensionar.");

    const resizeEnd = within(card).getByRole("button", { name: "Ajustar finalización de Matemática" });
    resizeEnd.focus();
    await user.keyboard("{ArrowDown}");
    const previousEnd = before.endTime ?? snapshot.timeSlots.find((slot) => slot.id === before.timeSlotId)?.endTime;
    if (!previousEnd) throw new Error("La clase no tiene hora de finalización.");

    expect(await repository.findBaseClass("clase-01" as never)).toMatchObject({
      id: before.id,
      startTime: before.startTime ?? snapshot.timeSlots.find((slot) => slot.id === before.timeSlotId)?.startTime,
      endTime: shiftLocalTime(previousEnd, 10),
    });
    expect(toast.success).toHaveBeenCalledWith("Duración actualizada: 07:20–08:20.");
  });

  it("extiende una tarjeta diez minutos hacia arriba desde el asa inicial", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    const { user, repository } = await renderBaseSchedule(snapshot);
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    if (!card) throw new Error("No se encontró la clase a redimensionar.");

    within(card).getByRole("button", { name: "Ajustar inicio de Matemática" }).focus();
    await user.keyboard("{ArrowUp}");

    expect(await repository.findBaseClass("clase-01" as never)).toMatchObject({
      id: "clase-01",
      startTime: "07:10",
      endTime: "08:10",
    });
    expect(toast.success).toHaveBeenCalledWith("Duración actualizada: 07:10–08:10.");
  });

  it("cancela una duplicación sin crear registros", async () => {
    const { user, repository } = await renderBaseSchedule();
    const before = await repository.listBaseClasses();
    const source = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    if (!source) throw new Error("No se encontró la clase a duplicar.");

    await user.click(within(source).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Duplicar clase base" });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(await repository.listBaseClasses()).toEqual(before);
    expect(screen.queryByRole("dialog", { name: "Duplicar clase base" })).not.toBeInTheDocument();
  });

  it("bloquea una ampliación que se superpone y conserva ambas clases", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses
      .filter((item) => item.id === "clase-01" || item.id === "clase-02")
      .map((item) => item.id === "clase-01"
        ? { ...item, dayOfWeek: "monday", startTime: validTime("08:00"), endTime: validTime("09:00") }
        : { ...item, dayOfWeek: "monday", startTime: validTime("09:00"), endTime: validTime("10:00") });
    const { user, repository } = await renderBaseSchedule(snapshot);
    const before = await repository.listBaseClasses();
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    if (!card) throw new Error("No se encontró la clase a redimensionar.");

    within(card).getByRole("button", { name: "Ajustar finalización de Matemática" }).focus();
    await user.keyboard("{ArrowDown}");

    expect(await repository.listBaseClasses()).toEqual(before);
    expect(toast.error).toHaveBeenCalledWith("No se puede redimensionar: el horario se superpone con otra clase.");
  });

  it("impide extender una tarjeta fuera del día", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses
      .filter((item) => item.id === "clase-01")
      .map((item) => ({ ...item, startTime: validTime("23:00"), endTime: validTime("23:55") }));
    const { user, repository } = await renderBaseSchedule(snapshot);
    const before = await repository.listBaseClasses();
    const card = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    if (!card) throw new Error("No se encontró la clase a redimensionar.");

    within(card).getByRole("button", { name: "Ajustar finalización de Matemática" }).focus();
    await user.keyboard("{ArrowDown}");

    expect(await repository.listBaseClasses()).toEqual(before);
    expect(toast.error).toHaveBeenCalledWith("El horario debe permanecer dentro del mismo día.");
  });
});

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}
