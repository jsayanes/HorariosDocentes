// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { ScheduleGrid } from "./schedule-grid";

describe("ScheduleGrid", () => {
  it("muestra grupo, materia, institución y horario en la celda correcta", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    const value = week.value.classes.find((item) => item.baseClassId === "clase-01")!;
    render(<ScheduleGrid classes={[value]} timeSlots={snapshot.timeSlots} />);
    const card = screen.getByRole("article", { name: /1.º BD, Matemática, Liceo N.º 12 Dr. Luis Batlle/ });
    expect(within(card).getByText("1.º BD")).toBeInTheDocument();
    expect(within(card).getByText("Matemática")).toBeInTheDocument();
    expect(within(card).getByText("Liceo 12")).toBeInTheDocument();
    expect(within(card).getByText(/07:20–08:10/)).toBeInTheDocument();
    expect(card).toHaveStyle({ backgroundColor: value.color });
    expect(screen.getAllByRole("article", { name: /1.º BD, Matemática/ })).toHaveLength(1);
    expect(screen.getByText("Lunes")).toBeInTheDocument();
  });

  it("conserva textos largos y aplica contención visual en la tarjeta", () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.groups[0] = { ...snapshot.groups[0], name: "1.º Bachillerato Diversificación Científica Grupo Vespertino" };
    snapshot.subjects[0] = { ...snapshot.subjects[0], name: "Introducción a la Programación y Resolución de Problemas Computacionales" };
    snapshot.institutions[0] = { ...snapshot.institutions[0], abbreviation: "IESFT Montevideo" };
    const week = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    const value = week.value.classes.find((item) => item.baseClassId === "clase-01")!;
    render(<ScheduleGrid classes={[value]} timeSlots={snapshot.timeSlots} />);
    const card = screen.getByRole("article", { name: /Bachillerato Diversificación Científica/ });
    expect(within(card).getByText("1.º Bachillerato Diversificación Científica Grupo Vespertino")).toHaveClass("break-words");
    expect(within(card).getByText("Introducción a la Programación y Resolución de Problemas Computacionales")).toHaveClass("break-words");
    expect(within(card).getByText("IESFT Montevideo")).toHaveClass("break-words");
    expect(within(card).getByText(/07:20–08:10/)).toBeInTheDocument();
    expect(card).toHaveStyle({ backgroundColor: value.color });
  });

  it("preserva días, franjas ordenadas y scroll horizontal controlado", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    render(<ScheduleGrid classes={[week.value.classes[0]]} timeSlots={snapshot.timeSlots} />);
    const grid = screen.getByLabelText("Grilla semanal, desplazable horizontalmente");
    expect(grid).toHaveClass("overflow-auto");
    expect(grid.firstElementChild).toHaveClass("min-w-schedule-board");
    expect(["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"].map((day) => screen.getByText(day))).toHaveLength(5);
    expect(screen.getAllByRole("group")).toHaveLength(75);
    expect(screen.getByText(/Mañana · 1.º/)).toBeInTheDocument();
    expect(screen.getByText(/Interturno · 0.º/)).toBeInTheDocument();
    expect(screen.getByText(/Tarde · 1.º/)).toBeInTheDocument();
    expect(screen.getByText(/Nocturno · 7.º/)).toBeInTheDocument();
    expect(screen.getAllByText("07:20–08:10").length).toBeGreaterThan(0);
    expect(screen.getAllByText("18:15–19:00").length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain("franja-01");
    expect(screen.getByRole("article", { name: /1.º BD, Matemática/ })).toBeInTheDocument();
  });

  it("mantiene el día vacío visible y sin tarjetas", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    render(<ScheduleGrid classes={[week.value.classes.find((item) => item.baseClassId === "clase-01")!]} timeSlots={snapshot.timeSlots} />);
    expect(screen.getByText("Martes")).toBeInTheDocument();
    const emptyCell = screen.getByRole("group", { name: "Martes, turno mañana, módulo 1.º, de 07:20 a 08:10" });
    expect(within(emptyCell).queryAllByRole("article")).toHaveLength(0);
    expect(within(emptyCell).queryByText("Sin clases")).not.toBeInTheDocument();
  });
});
