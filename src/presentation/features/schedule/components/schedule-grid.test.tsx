// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { getAccessibleClassPalette, getContrastRatio } from "@/domain/schedule/colors";
import { createInitialScheduleSnapshot, DEMO_WEEK_START } from "@/test/fixtures/schedule-fixtures";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { ScheduleGrid } from "./schedule-grid";

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}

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
    expect(within(card).queryByText("Base")).not.toBeInTheDocument();
    expect(within(card).getByText(/07:20–08:10/)).toBeInTheDocument();
    expect(card).toHaveAttribute("data-card-density", "compact");
    expect(card).toHaveClass("overflow-hidden");
    const palette = getAccessibleClassPalette(value.color);
    expect(card).toHaveStyle({ backgroundColor: palette.surface });
    expect(getContrastRatio(palette.surface, palette.foreground)).toBeGreaterThanOrEqual(4.5);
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
    expect(card).toHaveStyle({ backgroundColor: getAccessibleClassPalette(value.color).surface });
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

  it("calcula las columnas desde los días configurados, sin una cantidad fija", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;

    render(
      <ScheduleGrid
        classes={week.value.classes}
        timeSlots={snapshot.timeSlots}
        activeDays={["monday", "wednesday", "saturday", "sunday"]}
      />,
    );

    const grid = screen.getByLabelText("Grilla semanal, desplazable horizontalmente");
    expect(grid.firstElementChild).toHaveStyle({ "--schedule-day-count": "4" });
    expect(grid.firstElementChild).toHaveStyle({ minWidth: "33.5rem" });
    expect(["Lunes", "Miércoles", "Sábado", "Domingo"].map((day) => screen.getByText(day))).toHaveLength(4);
    expect(screen.queryByText("Martes")).not.toBeInTheDocument();
    expect(screen.getAllByRole("group")).toHaveLength(60);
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

  it("oculta globalmente las franjas sin uso y compacta la grilla cuando se solicita", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    const value = week.value.classes.find((item) => item.baseClassId === "clase-01")!;

    render(<ScheduleGrid classes={[value]} timeSlots={snapshot.timeSlots} hideUnusedTimeSlots />);

    expect(screen.getAllByRole("group")).toHaveLength(5);
    expect(screen.getAllByText("07:20–08:10")).toHaveLength(2);
    expect(screen.queryByText("18:15–19:00")).not.toBeInTheDocument();
  });

  it("deja una separación visible cuando dos tarjetas tienen recreo entre ellas", () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) =>
      slot.id === "franja-02"
        ? { ...slot, startTime: validTime("08:15"), endTime: validTime("08:55") }
        : slot,
    );
    const week = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    const mondayClasses = week.value.classes.filter((item) =>
      item.baseClassId === "clase-01" || item.baseClassId === "clase-02",
    );

    render(<ScheduleGrid classes={mondayClasses} timeSlots={snapshot.timeSlots} />);

    const firstCard = screen.getByRole("article", { name: /1.º BD, Matemática/ });
    const secondCard = screen.getByRole("article", { name: /2.º EMT Informática, Programación/ });
    const secondCell = screen.getByRole("group", { name: /Lunes, turno mañana, módulo 2.º, de 08:15 a 08:55/ });
    expect(firstCard).toHaveStyle({ height: "75px" });
    expect(Number.parseFloat(secondCard.style.height)).toBeCloseTo(60);
    expect(secondCell).toHaveStyle({ top: "83px" });
  });

  it("puede ocupar el alto disponible para la consulta pública sin cambiar la escala continua", () => {
    const snapshot = createInitialScheduleSnapshot();
    const week = buildEffectiveWeek({ ...snapshot, weeklyChanges: [] }, DEMO_WEEK_START);
    if (!week.ok) throw week.error;

    render(<ScheduleGrid classes={[week.value.classes[0]]} timeSlots={snapshot.timeSlots} hideUnusedTimeSlots fillAvailableHeight />);

    const grid = screen.getByLabelText("Grilla semanal, desplazable horizontalmente");
    expect(grid).toHaveAttribute("data-fill-available-height", "true");
    expect(grid).toHaveClass("h-full");
    expect(grid).toHaveAttribute("data-time-scale", "continuous");
  });

  it("posiciona por horas exactas y ofrece asas accesibles en pasos de diez minutos", async () => {
    const user = userEvent.setup();
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses[0] = {
      ...snapshot.baseClasses[0],
      startTime: "07:25" as typeof snapshot.timeSlots[0]["startTime"],
      endTime: "08:35" as typeof snapshot.timeSlots[0]["endTime"],
    };
    const week = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
    if (!week.ok) throw week.error;
    const value = week.value.classes.find((item) => item.baseClassId === "clase-01")!;
    const onResize = vi.fn();
    render(<ScheduleGrid classes={[value]} timeSlots={snapshot.timeSlots} onResize={onResize} />);
    const card = screen.getByRole("article", { name: /1.º BD, Matemática/ });
    expect(within(card).getByText("07:25–08:35")).toBeInTheDocument();
    expect(screen.getByLabelText("Grilla semanal, desplazable horizontalmente")).toHaveAttribute("data-time-scale", "continuous");
    const endHandle = within(card).getByRole("button", { name: "Ajustar finalización de Matemática" });
    endHandle.focus();
    await user.keyboard("{ArrowDown}");
    expect(onResize).toHaveBeenCalledWith(value, "end", 10);
  });
});
