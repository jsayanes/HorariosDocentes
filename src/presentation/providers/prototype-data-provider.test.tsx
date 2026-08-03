/** @vitest-environment jsdom */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

const runtime = vi.hoisted(() => ({ create: vi.fn(), cloudCreate: vi.fn(), getSnapshot: vi.fn(), session: { getStatus: vi.fn(), createProtection: vi.fn(), unlock: vi.fn(), lock: vi.fn() }, activate: vi.fn() }));
const publicRuntime = vi.hoisted(() => ({ read: vi.fn(), publish: vi.fn(), write: vi.fn() }));
vi.mock("@/config/client-schedule-composition", () => ({ createClientScheduleComposition: runtime.create, createCloudScheduleComposition: runtime.cloudCreate }));
vi.mock("@/config/prototype-composition", () => ({ scheduleApplication: { getSnapshot: runtime.getSnapshot } }));
vi.mock("@/presentation/providers/public-schedule-cache", () => ({
  DEFAULT_PUBLIC_ACTIVE_DAYS: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  readPublicScheduleFromCloud: publicRuntime.read,
  publishPublicScheduleToCloud: publicRuntime.publish,
  writePublicScheduleCache: publicRuntime.write,
}));
vi.mock("@/components/auth/cloud-auth-form", () => ({ CloudAuthForm: ({ onAuthenticated }: { onAuthenticated?: () => void }) => <><p>Formulario cloud</p><button onClick={onAuthenticated}>Autenticar cloud de prueba</button></> }));
import { PrototypeDataProvider, usePrototypeData } from "./prototype-data-provider";

function Probe() { const { snapshot, publicSchedule, lock, requestEditing } = usePrototypeData(); return <><p>Datos: {snapshot?.locations.length}</p><p>Publicos: {publicSchedule?.snapshot.baseClasses.length ?? 0}</p><button onClick={requestEditing}>Editar</button><button onClick={lock}>Bloquear</button></>; }
describe("PrototypeDataProvider protegido", () => {
  beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); window.sessionStorage.clear(); publicRuntime.read.mockResolvedValue(null); publicRuntime.publish.mockResolvedValue(undefined); vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(null) })); runtime.create.mockResolvedValue({ session: runtime.session, activate: runtime.activate, application: { getSnapshot: runtime.getSnapshot } }); runtime.cloudCreate.mockResolvedValue({ session: runtime.session, activate: runtime.activate, application: { getSnapshot: runtime.getSnapshot } }); runtime.activate.mockResolvedValue({}); });
  it("muestra creación en una base sin protección y carga datos luego de proteger", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "unprotected" }); runtime.getSnapshot.mockResolvedValue({ ok: true, value: createInitialScheduleSnapshot() }); const user = userEvent.setup({ document }); render(<PrototypeDataProvider compositionFactory={runtime.create}><Probe /></PrototypeDataProvider>);
    await screen.findByRole("heading", { name: /protegé tus datos/i }); await user.type(screen.getByLabelText("Contraseña"), "contraseña de prueba"); await user.type(screen.getByLabelText("Confirmar contraseña"), "contraseña de prueba"); await user.click(screen.getByRole("button", { name: /proteger mis datos/i }));
    await screen.findByText("Datos: 3"); expect(runtime.session.createProtection).toHaveBeenCalledTimes(1);
  });
  it("bloquear elimina la vista de datos y vuelve a desbloqueo", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "locked" }); const user = userEvent.setup({ document }); render(<PrototypeDataProvider compositionFactory={runtime.create}><Probe /></PrototypeDataProvider>); await screen.findByRole("heading", { name: /desbloqueá tus datos/i }); await user.type(screen.getByLabelText("Contraseña"), "contraseña de prueba"); runtime.getSnapshot.mockResolvedValue({ ok: true, value: createInitialScheduleSnapshot() }); await user.click(screen.getByRole("button", { name: "Desbloquear" })); await screen.findByText("Datos: 3"); await user.click(screen.getByRole("button", { name: "Bloquear" })); await waitFor(() => expect(screen.getByRole("heading", { name: /desbloqueá tus datos/i })).toBeInTheDocument()); expect(runtime.session.lock).toHaveBeenCalledTimes(1);
  });
  it("muestra la lectura pública sin contraseña y solicita autenticación cloud sólo al habilitar edición", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "unlocked" });
    render(<PrototypeDataProvider><Probe /></PrototypeDataProvider>);

    expect(screen.queryByRole("heading", { name: /desbloqueá tus datos/i })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Editar" }));
    expect(await screen.findByText("Formulario cloud")).toBeInTheDocument();
    expect(runtime.create).not.toHaveBeenCalled();
  });

  it("no muestra ni republica un caché público antiguo antes de desbloquear", () => {
    window.localStorage.setItem("planificador-docente.public-schedule.v1", JSON.stringify({
      snapshot: {
        academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [],
        baseClasses: [{ id: "horario-antiguo" }], weeklyChanges: [],
      },
      activeDays: ["monday"],
    }));

    render(<PrototypeDataProvider><Probe /></PrototypeDataProvider>);

    expect(screen.getByText("Publicos: 0")).toBeInTheDocument();
    expect(publicRuntime.read).toHaveBeenCalledTimes(1);
  });

  it("espera que la proyección pública cloud se confirme antes de mostrar los cambios privados", async () => {
    runtime.session.getStatus.mockReturnValue({ status: "unlocked" });
    runtime.getSnapshot.mockResolvedValue({ ok: true, value: createInitialScheduleSnapshot() });
    let resolvePublication: (() => void) | undefined;
    publicRuntime.publish.mockImplementation(
      () => new Promise<void>((resolve) => { resolvePublication = resolve; }),
    );
    const user = userEvent.setup({ document });

    render(<PrototypeDataProvider><Probe /></PrototypeDataProvider>);
    await user.click(await screen.findByRole("button", { name: "Editar" }));
    await user.click(await screen.findByRole("button", { name: "Autenticar cloud de prueba" }));
    await waitFor(() => expect(publicRuntime.publish).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Datos: 3")).not.toBeInTheDocument();

    resolvePublication?.();

    expect(await screen.findByText("Datos: 3")).toBeInTheDocument();
    expect(publicRuntime.write).toHaveBeenCalledTimes(1);
  });
});
