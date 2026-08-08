// @vitest-environment jsdom

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { BaseClassForm } from "./base-class-form";
import { WeeklyCancellationForm } from "./weekly-cancellation-form";
import { WeeklyExtraClassForm } from "./weekly-extra-class-form";
import { WeeklyMoveForm } from "./weekly-move-form";

const snapshot = createInitialScheduleSnapshot();
const initialWeek = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
if (!initialWeek.ok) throw initialWeek.error;
const baseEffectiveClass = initialWeek.value.classes.find((item) => item.baseClassId === "clase-02")!;

describe("formularios semanales", () => {
  function createDeferred<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    const promise = new Promise<T>((resolvePromise) => { resolve = resolvePromise; });
    return { promise, resolve };
  }
  it("crea una clase base con notas y color específico, y permite volver al color heredado", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
    render(<BaseClassForm value={null} academicYears={snapshot.academicYears} groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} timeSlots={snapshot.timeSlots} onSubmit={onSubmit} onCancel={vi.fn()} />);

    expect(screen.getByLabelText("Año lectivo")).toBeInTheDocument();
    expect(screen.getByLabelText("Grupo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Usar #C33D4C" }));
    await user.type(screen.getByLabelText("Notas (opcionales)"), "Clase de apoyo");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ color: "#C33D4C", notes: "Clase de apoyo" })));
    await user.click(screen.getByRole("button", { name: "Usar color heredado" }));
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("");
  });

  it("muestra errores accesibles de campos obligatorios de la extraordinaria", async () => {
    const user = userEvent.setup();
    render(<WeeklyExtraClassForm groups={[]} subjects={[]} institutions={[]} timeSlots={[]} onSubmit={vi.fn().mockResolvedValue(false)} onCancel={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Guardar clase" }));
    expect((await screen.findAllByRole("alert")).length).toBeGreaterThanOrEqual(3);
  });

  it("ofrece altas rápidas relacionadas al crear una extraordinaria", () => {
    render(<WeeklyExtraClassForm groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} timeSlots={snapshot.timeSlots} onSubmit={vi.fn().mockResolvedValue(false)} onCancel={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Nueva institución" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva materia" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuevo grupo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva franja horaria" })).toBeInTheDocument();
  });

  it("conserva los valores de la extraordinaria cuando el guardado falla", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);
    render(<WeeklyExtraClassForm groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} timeSlots={snapshot.timeSlots} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Día"), "sunday");
    await user.type(screen.getByLabelText("Notas"), "Mantener ante error");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(screen.getByLabelText("Notas")).toHaveValue("Mantener ante error");
  });

  it("precarga y envía destino y notas al editar un movimiento sin doble envío", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<() => Promise<boolean>>().mockImplementation(async () => new Promise(() => {}));
    const existing = snapshot.weeklyChanges.find((change) => change.type === "move")!;
    render(<WeeklyMoveForm value={baseEffectiveClass} existing={existing} timeSlots={snapshot.timeSlots} onSubmit={onSubmit} onCancel={vi.fn()} />);

    expect(screen.getByText(/Origen:/)).toBeInTheDocument();
    expect(screen.getByLabelText("Día de destino")).toHaveValue(existing.targetDayOfWeek);
    expect(screen.getByLabelText("Franja de destino")).toHaveValue(existing.targetTimeSlotId);
    await user.clear(screen.getByLabelText("Notas (opcionales)"));
    await user.type(screen.getByLabelText("Notas (opcionales)"), "Nueva nota");
    await user.click(screen.getByRole("button", { name: "Guardar movimiento" }));
    expect(await screen.findByRole("button", { name: "Guardando…" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Guardando…" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("muestra alcance semanal, precarga notas de cancelación y permite cancelar sin guardar", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const existing = snapshot.weeklyChanges.find((change) => change.type === "cancellation")!;
    render(<WeeklyCancellationForm value={baseEffectiveClass} existing={existing} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={onCancel} />);

    expect(screen.getByText("La clase se cancelará únicamente durante la semana seleccionada.")).toBeInTheDocument();
    expect(screen.getByLabelText("Notas (opcionales)")).toHaveValue(existing.notes);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("inicializa formularios de alta sin cambios previos", () => {
    const { unmount } = render(<WeeklyMoveForm value={baseEffectiveClass} timeSlots={snapshot.timeSlots} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Día de destino")).toHaveValue(baseEffectiveClass.dayOfWeek);
    unmount();

    render(<WeeklyCancellationForm value={baseEffectiveClass} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Notas (opcionales)")).toHaveValue("");
  });

  it("precarga una extraordinaria existente para su edición", () => {
    const existing = snapshot.weeklyChanges.find((change) => change.type === "extra");
    if (!existing || existing.type !== "extra") throw new Error("Falta la extraordinaria de fixture.");
    render(<WeeklyExtraClassForm value={existing} groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} timeSlots={snapshot.timeSlots} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Día")).toHaveValue(existing.dayOfWeek);
    expect(screen.getByLabelText("Notas")).toHaveValue(existing.notes);
  });

  it("impide el doble envío del movimiento mientras guarda", async () => {
    const user = userEvent.setup();
    const deferred = createDeferred<boolean>();
    const onSubmit = vi.fn<() => Promise<boolean>>().mockReturnValue(deferred.promise);
    render(<WeeklyMoveForm value={baseEffectiveClass} timeSlots={snapshot.timeSlots} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Día de destino"), "sunday");
    await user.type(screen.getByLabelText("Notas (opcionales)"), "  Único envío  ");
    await user.click(screen.getByRole("button", { name: "Guardar movimiento" }));
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledOnce();
    await act(async () => { deferred.resolve(true); await deferred.promise; });
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar movimiento" })).toBeEnabled());
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ dayOfWeek: "sunday", notes: "Único envío" }));
  });
});
