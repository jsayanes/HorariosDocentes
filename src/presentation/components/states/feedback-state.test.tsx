// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FeedbackState } from "./feedback-state";

describe("FeedbackState", () => {
  it("anuncia una carga sin ocultar su contenido", () => {
    render(<FeedbackState kind="loading" />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("Cargando información")).toBeInTheDocument();
  });

  it("anuncia errores y conserva una acción de reintento accesible", () => {
    render(<FeedbackState kind="error" onRetry={() => undefined} />);

    expect(screen.getByRole("alert")).toHaveAttribute("aria-live", "assertive");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});
