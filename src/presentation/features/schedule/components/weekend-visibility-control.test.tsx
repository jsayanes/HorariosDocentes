// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { WeekendVisibilityControl } from "./weekend-visibility-control";

describe("WeekendVisibilityControl", () => {
  it("permite mostrar u ocultar sábado y domingo de forma independiente", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    render(
      <WeekendVisibilityControl
        activeDays={["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]}
        onToggle={onToggle}
        onReset={vi.fn()}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "Mostrar sábado" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Mostrar domingo" })).not.toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: "Mostrar sábado" }));
    await user.click(screen.getByRole("checkbox", { name: "Mostrar domingo" }));

    expect(onToggle).toHaveBeenNthCalledWith(1, "saturday", false);
    expect(onToggle).toHaveBeenNthCalledWith(2, "sunday", true);
  });

  it("oculta ambos días desde una sola acción", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();

    render(
      <WeekendVisibilityControl
        activeDays={["monday", "saturday", "sunday"]}
        onToggle={vi.fn()}
        onReset={onReset}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Ocultar ambos" }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
