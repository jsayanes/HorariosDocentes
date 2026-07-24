// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ColorPickerField } from "./color-picker-field";

function Harness() {
  const [color, setColor] = useState("");
  return <><ColorPickerField value={color} onChange={setColor} inheritedFrom="Matemática" /><output>{color || "heredado"}</output></>;
}

describe("ColorPickerField", () => {
  it("selecciona un preset y permite volver a heredado", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Usar #315BE8" }));
    expect(screen.getByRole("status")).toHaveTextContent("#315BE8");
    await user.click(screen.getByRole("button", { name: "Usar color heredado" }));
    expect(screen.getByRole("status")).toHaveTextContent("heredado");
  });
});
