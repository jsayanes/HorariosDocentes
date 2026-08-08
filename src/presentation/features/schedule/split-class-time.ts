export type SplitMode = "single" | "fixed" | "custom" | "breaks";

function toMinutes(value: string): number { const [h, m] = value.split(":").map(Number); return h * 60 + m; }
function toTime(value: number): string { return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; }

export type SplitOptions = { mode?: SplitMode; minutes?: number; breakMinutes?: number };
export function splitClassTime(start: string, end: string, options: SplitOptions = {}): Array<{ startTime: string; endTime: string }> {
  const mode = options.mode ?? "single";
  if (mode === "single") return [{ startTime: start, endTime: end }];
  const startMinutes = toMinutes(start); const endMinutes = toMinutes(end);
  const duration = Math.max(1, options.minutes ?? 45); const pause = mode === "breaks" ? Math.max(0, options.breakMinutes ?? 0) : 0;
  const result: Array<{ startTime: string; endTime: string }> = [];
  let cursor = startMinutes;
  while (cursor < endMinutes) {
    const finish = Math.min(cursor + duration, endMinutes);
    result.push({ startTime: toTime(cursor), endTime: toTime(finish) });
    cursor = finish + pause;
  }
  return result;
}
