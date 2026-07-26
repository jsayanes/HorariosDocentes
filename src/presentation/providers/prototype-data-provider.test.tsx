/** @vitest-environment jsdom */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

const runtime = vi.hoisted(() => ({
  getSnapshot: vi.fn(),
}));

vi.mock("@/config/prototype-composition", () => ({
  scheduleApplication: { getSnapshot: runtime.getSnapshot },
}));

import { PrototypeDataProvider, usePrototypeData } from "./prototype-data-provider";

function StateProbe() {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  return <>
    {loading ? <p>Cargando</p> : error ? <button onClick={() => void refresh()}>Reintentar: {error}</button> : <p>Datos: {snapshot?.locations.length}</p>}
    <button onClick={() => { void refresh(); void refresh(); }}>Doble reintento</button>
  </>;
}

describe("PrototypeDataProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("expone carga, error y reintento sin conservar un snapshot fallido", async () => {
    const snapshot = createInitialScheduleSnapshot();
    runtime.getSnapshot
      .mockResolvedValueOnce({ ok: false, error: new Error("IndexedDB bloqueado") })
      .mockResolvedValueOnce({ ok: true, value: snapshot });
    const user = userEvent.setup();

    render(<PrototypeDataProvider><StateProbe /></PrototypeDataProvider>);

    const retry = await screen.findByRole("button", { name: /reintentar/i });
    expect(screen.queryByText(/datos:/i)).not.toBeInTheDocument();
    await user.click(retry);

    await waitFor(() => expect(screen.getByText(`Datos: ${snapshot.locations.length}`)).toBeInTheDocument());
    expect(runtime.getSnapshot).toHaveBeenCalledTimes(2);
  });

  it("comparte una única operación ante un doble reintento", async () => {
    const snapshot = createInitialScheduleSnapshot();
    runtime.getSnapshot.mockResolvedValue({ ok: true, value: snapshot });
    const user = userEvent.setup();

    render(<PrototypeDataProvider><StateProbe /></PrototypeDataProvider>);
    await screen.findByText(`Datos: ${snapshot.locations.length}`);
    await user.click(screen.getByRole("button", { name: "Doble reintento" }));

    await waitFor(() => expect(runtime.getSnapshot).toHaveBeenCalledTimes(2));
  });
});
