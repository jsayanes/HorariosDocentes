// @vitest-environment jsdom

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { BaseClassForm } from "./base-class-form";

const snapshot = createInitialScheduleSnapshot();
const props = {
  academicYears: snapshot.academicYears,
  groups: snapshot.groups,
  subjects: snapshot.subjects,
  institutions: snapshot.institutions,
  timeSlots: snapshot.timeSlots,
};

describe("BaseClassForm", () => {
  it("renderiza todos los campos accesibles en modo alta y permite cancelar", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<BaseClassForm {...props} value={null} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={onCancel} />);

    expect(screen.getByLabelText("Año lectivo")).toBeInTheDocument();
    expect(screen.getByLabelText("Grupo")).toBeInTheDocument();
    expect(screen.getByLabelText("Día")).toBeInTheDocument();
    expect(screen.getByLabelText("Franja horaria")).toBeInTheDocument();
    expect(screen.getByText(/Materia:/)).toBeInTheDocument();
    expect(screen.getByText(/Color efectivo heredado/)).toBeInTheDocument();
    expect(screen.getByLabelText("Notas (opcionales)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva institución" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva materia" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuevo grupo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuevo año lectivo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva franja horaria" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("abre el alta rápida de grupo sin abandonar los valores ya cargados", async () => {
    const user = userEvent.setup();
    render(<BaseClassForm {...props} value={null} onSubmit={vi.fn().mockResolvedValue(false)} onCancel={vi.fn()} />);

    await user.selectOptions(screen.getByLabelText("Día"), "sunday");
    await user.click(screen.getByRole("button", { name: "Nuevo grupo" }));

    expect(screen.getByRole("region", { name: "Crear grupo sin salir" })).toBeInTheDocument();
    expect(screen.getByLabelText("Institución")).toBeInTheDocument();
    expect(screen.getByLabelText("Materia")).toBeInTheDocument();
    expect(screen.getByLabelText("Día")).toHaveValue("sunday");
  });

  it("ordena las 15 franjas por orden global y diferencia módulos repetidos por turno", () => {
    render(<BaseClassForm {...props} value={null} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);

    const slotSelector = screen.getByLabelText("Franja horaria");
    expect(within(slotSelector).getAllByRole("option")).toHaveLength(16);
    expect(within(slotSelector).getByRole("option", { name: "Mañana · 1.º · 07:20 a 08:10" })).toHaveValue("franja-01");
    expect(within(slotSelector).getByRole("option", { name: "Interturno · 0.º · 12:10 a 12:55" })).toHaveValue("franja-07");
    expect(within(slotSelector).getByRole("option", { name: "Tarde · 1.º · 13:00 a 13:40" })).toHaveValue("franja-08");
    expect(within(slotSelector).getByRole("option", { name: "Nocturno · 8.º · 18:15 a 19:00" })).toHaveValue("franja-15");
  });

  it("envía color y notas normalizadas una sola vez mientras guarda", async () => {
    const user = userEvent.setup();
    let resolveSubmit: (value: boolean) => void;
    const onSubmit = vi.fn(() => new Promise<boolean>((resolve) => { resolveSubmit = resolve; }));
    render(<BaseClassForm {...props} value={null} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Usar #C33D4C" }));
    await user.type(screen.getByLabelText("Notas (opcionales)"), "  Preparación  ");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));
    expect(await screen.findByRole("button", { name: "Guardando…" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Guardando…" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ color: "#C33D4C", notes: "Preparación" }));
    resolveSubmit!(true);
  });

  it("precarga y reinicia los valores al cambiar la entidad", async () => {
    const first = snapshot.baseClasses[0];
    const second = snapshot.baseClasses[3];
    const rendered = render(<BaseClassForm {...props} value={first} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Día")).toHaveValue(first.dayOfWeek);
    expect(screen.getByLabelText("Franja horaria")).toHaveValue(first.timeSlotId);
    rendered.rerender(<BaseClassForm {...props} value={{ ...second, color: "#315BE8", notes: "Segunda" }} onSubmit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    await waitFor(() => expect(screen.getByLabelText("Grupo")).toHaveValue(second.groupId));
    expect(screen.getByLabelText("Día")).toHaveValue(second.dayOfWeek);
    expect(screen.getByLabelText("Franja horaria")).toHaveValue(second.timeSlotId);
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("#315BE8");
    expect(screen.getByLabelText("Notas (opcionales)")).toHaveValue("Segunda");
  });

  it("conserva valores cuando el guardado indica fallo y permite volver al color heredado", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<BaseClassForm {...props} value={null} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Día"), "sunday");
    await user.click(screen.getByRole("button", { name: "Usar #315BE8" }));
    await user.type(screen.getByLabelText("Notas (opcionales)"), "Reintentar");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Día")).toHaveValue("sunday");
    expect(screen.getByLabelText("Notas (opcionales)")).toHaveValue("Reintentar");
    await user.click(screen.getByRole("button", { name: "Usar color heredado" }));
    expect(screen.getByLabelText("Hexadecimal")).toHaveValue("");
  });

  it("resuelve los valores por defecto y el color del sistema cuando no hay catálogos asociados", () => {
    render(<BaseClassForm academicYears={[]} groups={[]} subjects={[]} institutions={[]} timeSlots={[]} value={null} onSubmit={vi.fn().mockResolvedValue(false)} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Año lectivo")).toHaveValue("");
    expect(screen.getByLabelText("Grupo")).toHaveValue("");
    expect(screen.getByLabelText("Franja horaria")).toHaveValue("");
    expect(screen.getByText("Color efectivo heredado de el sistema")).toBeInTheDocument();
  });

  it("informa el color heredado desde la materia cuando el grupo no define uno", () => {
    const group = { ...snapshot.groups[0], color: undefined };
    render(<BaseClassForm {...props} groups={[group]} value={null} onSubmit={vi.fn().mockResolvedValue(false)} onCancel={vi.fn()} />);
    expect(screen.getByText("Color efectivo heredado de la materia")).toBeInTheDocument();
  });

  it("permite ajustar inicio y finalización exactos después de elegir una franja", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<BaseClassForm {...props} value={null} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Franja horaria"), "franja-03");
    expect(screen.getByLabelText("Hora de inicio")).toHaveValue("08:55");
    expect(screen.getByLabelText("Hora de finalización")).toHaveValue("09:40");
    await user.clear(screen.getByLabelText("Hora de inicio"));
    await user.type(screen.getByLabelText("Hora de inicio"), "09:00");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      timeSlotId: "franja-03",
      startTime: "09:00",
      endTime: "09:40",
    })));
  });
});
