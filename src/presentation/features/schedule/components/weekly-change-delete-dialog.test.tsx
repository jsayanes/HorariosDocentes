// @vitest-environment jsdom

import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  WeeklyChangeDeleteDialog,
  type WeeklyChangeDeletionOperation,
} from "./weekly-change-delete-dialog";

type HarnessProps = {
  operation: WeeklyChangeDeletionOperation;
  confirmLabel: string;
  onConfirm: () => Promise<boolean>;
};

function DialogHarness({ operation, confirmLabel, onConfirm }: HarnessProps) {
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setPending(true);
    setError(undefined);
    const succeeded = await onConfirm();
    if (succeeded) setOpen(false);
    else setError("No se pudo completar la operación. Probá nuevamente.");
    setPending(false);
    return succeeded;
  }

  return <WeeklyChangeDeleteDialog open={open} onOpenChange={setOpen} operation={operation} title="Confirmación semanal" description="La operación solo afecta a esta semana." details={[{ label: "Grupo", value: "1.º BD" }, { label: "Semana", value: "20 al 26 de julio de 2026" }]} confirmLabel={confirmLabel} onConfirm={confirm} pending={pending} error={error} />;
}

describe("WeeklyChangeDeleteDialog", () => {
  it.each([
    ["move", "Revertir movimiento"],
    ["cancellation", "Revertir cancelación"],
    ["extra", "Eliminar extraordinaria"],
  ] as const)("abre la confirmación de %s y permite cancelarla sin ejecutar cambios", async (operation, confirmLabel) => {
    const user = userEvent.setup();
    const confirm = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
    render(<DialogHarness operation={operation} confirmLabel={confirmLabel} onConfirm={confirm} />);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Grupo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(confirm).not.toHaveBeenCalled();
  });

  it("confirma, se cierra sólo tras éxito y conserva el diálogo abierto para reintentar ante un fallo", async () => {
    const user = userEvent.setup();
    const confirm = vi.fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    render(<DialogHarness operation="move" confirmLabel="Revertir movimiento" onConfirm={confirm} />);

    await user.click(screen.getByRole("button", { name: "Revertir movimiento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo completar la operación");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Revertir movimiento" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});
