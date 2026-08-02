/** @vitest-environment jsdom */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

const runtime = vi.hoisted(() => ({ create: vi.fn(), cloudCreate: vi.fn(), getSnapshot: vi.fn(), session: { getStatus: vi.fn(), createProtection: vi.fn(), unlock: vi.fn(), lock: vi.fn() }, activate: vi.fn() }));
vi.mock("@/config/client-schedule-composition", () => ({ createClientScheduleComposition: runtime.create, createCloudScheduleComposition: runtime.cloudCreate }));
vi.mock("@/config/prototype-composition", () => ({ scheduleApplication: { getSnapshot: runtime.getSnapshot } }));
vi.mock("@/components/auth/cloud-auth-form", () => ({ CloudAuthForm: ({ onAuthenticated }: { onAuthenticated?: () => void }) => <><p>Formulario cloud</p><button onClick={onAuthenticated}>Autenticar cloud de prueba</button></> }));
import { PrototypeDataProvider, usePrototypeData } from "./prototype-data-provider";

function Probe() { const { snapshot, lock } = usePrototypeData(); return <><p>Datos: {snapshot?.locations.length}</p><button onClick={lock}>Bloquear</button></>; }
describe("PrototypeDataProvider protegido", () => {
  beforeEach(() => { vi.clearAllMocks(); window.sessionStorage.clear(); runtime.create.mockResolvedValue({ session: runtime.session, activate: runtime.activate, application: { getSnapshot: runtime.getSnapshot } }); runtime.activate.mockResolvedValue({}); });
  it("muestra creación en una base sin protección y carga datos luego de proteger", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "unprotected" }); runtime.getSnapshot.mockResolvedValue({ ok: true, value: createInitialScheduleSnapshot() }); const user = userEvent.setup({ document }); render(<PrototypeDataProvider compositionFactory={runtime.create}><Probe /></PrototypeDataProvider>);
    await screen.findByRole("heading", { name: /protegé tus datos/i }); await user.type(screen.getByLabelText("Contraseña"), "contraseña de prueba"); await user.type(screen.getByLabelText("Confirmar contraseña"), "contraseña de prueba"); await user.click(screen.getByRole("button", { name: /proteger mis datos/i }));
    await screen.findByText("Datos: 3"); expect(runtime.session.createProtection).toHaveBeenCalledTimes(1);
  });
  it("bloquear elimina la vista de datos y vuelve a desbloqueo", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "locked" }); const user = userEvent.setup({ document }); render(<PrototypeDataProvider compositionFactory={runtime.create}><Probe /></PrototypeDataProvider>); await screen.findByRole("heading", { name: /desbloqueá tus datos/i }); await user.type(screen.getByLabelText("Contraseña"), "contraseña de prueba"); runtime.getSnapshot.mockResolvedValue({ ok: true, value: createInitialScheduleSnapshot() }); await user.click(screen.getByRole("button", { name: "Desbloquear" })); await screen.findByText("Datos: 3"); await user.click(screen.getByRole("button", { name: "Bloquear" })); await waitFor(() => expect(screen.getByRole("heading", { name: /desbloqueá tus datos/i })).toBeInTheDocument()); expect(runtime.session.lock).toHaveBeenCalledTimes(1);
  });
  it("mantiene los errores cloud en el flujo cloud y permite reintentar sin pedir contraseña local", async () => {
    window.sessionStorage.setItem("planificador-docente.persistence-mode", "cloud");
    runtime.session.getStatus.mockReturnValue({ status: "unlocked" });
    runtime.cloudCreate.mockResolvedValue({ session: runtime.session, activate: runtime.activate, application: { getSnapshot: vi.fn().mockResolvedValue({ ok: false, error: new Error("cloud") }) } });
    render(<PrototypeDataProvider><Probe /></PrototypeDataProvider>);

    await userEvent.setup().click(await screen.findByRole("button", { name: "Autenticar cloud de prueba" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos abrir la sesión cloud.");
    expect(screen.getByRole("button", { name: "Reintentar conexión cloud" })).toBeInTheDocument();
    expect(screen.getByText("Formulario cloud")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /desbloqueá tus datos/i })).not.toBeInTheDocument();
  });
});
