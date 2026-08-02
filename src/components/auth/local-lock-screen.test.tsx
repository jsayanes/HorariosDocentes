/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LocalLockScreen } from "./local-lock-screen";
it("ofrece creación accesible con advertencia y confirmación", async () => { const submit = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup(); render(<LocalLockScreen mode="create" onSubmit={submit} />); expect(screen.getByText(/no puede recuperarse/i)).toBeInTheDocument(); expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "new-password"); await user.type(screen.getByLabelText("Contraseña"), "contraseña"); await user.type(screen.getByLabelText("Confirmar contraseña"), "contraseña"); await user.click(screen.getByRole("button", { name: /proteger/i })); expect(submit).toHaveBeenCalledWith("contraseña", "contraseña"); });
