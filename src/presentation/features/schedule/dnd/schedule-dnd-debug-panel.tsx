export type ScheduleDndDebugResult = "idle" | "dragging" | "over-target" | "ignored" | "saving" | "success" | "overlap" | "repository-error" | "cancelled";
export type ScheduleDndDebugState = { dragStartActiveId: string | null; dragOverId: string | null; dragEndActiveId: string | null; dragEndOverId: string | null; result: ScheduleDndDebugResult };
export function ScheduleDndDebugPanel({ state }: { state: ScheduleDndDebugState }) {
  const value = (item: string | null) => item ?? "none";
  return <aside aria-label="Diagnóstico DnD" className="pointer-events-none fixed bottom-4 right-4 z-50 rounded-lg border bg-background/95 p-3 font-mono text-xs shadow-lg"><p className="mb-2 font-bold">Diagnóstico DnD</p><p>Drag start: {value(state.dragStartActiveId)}</p><p>Drag over: {value(state.dragOverId)}</p><p>Drag end active: {value(state.dragEndActiveId)}</p><p>Drag end over: {value(state.dragEndOverId)}</p><p>Resultado: {state.result}</p></aside>;
}
