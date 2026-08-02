/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { PersistenceModeStep } from "./persistence-mode-step";

it("permite elegir local o cloud y explica que no existe migración implícita", async () => {
  const onSelect = vi.fn();
  const user = userEvent.setup({ document });
  render(<PersistenceModeStep onSelect={onSelect} />);

  expect(screen.getByText(/no copia ni mezcla datos/i)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /almacenamiento cloud/i }));
  expect(onSelect).toHaveBeenCalledWith("cloud");
});
