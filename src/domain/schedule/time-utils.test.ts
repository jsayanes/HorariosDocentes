import { describe, expect, it } from "vitest";

import { parseLocalTime } from "./value-objects/local-time";
import { durationInMinutes, shiftLocalTime, snapMinutes } from "./time-utils";

function time(value: string) {
  const parsed = parseLocalTime(value);
  if (!parsed.ok) throw parsed.error;
  return parsed.value;
}

describe("utilidades de tiempo del horario", () => {
  it("calcula duraciones y desplaza horas dentro del día", () => {
    expect(durationInMinutes(time("08:05"), time("09:35"))).toBe(90);
    expect(shiftLocalTime(time("08:05"), 10)).toBe("08:15");
    expect(shiftLocalTime(time("08:05"), -5)).toBe("08:00");
  });

  it("rechaza desplazamientos fuera del día", () => {
    expect(shiftLocalTime(time("00:00"), -5)).toBeNull();
    expect(shiftLocalTime(time("23:55"), 5)).toBeNull();
  });

  it("ajusta minutos al paso predeterminado o indicado", () => {
    expect(snapMinutes(7)).toBe(10);
    expect(snapMinutes(14)).toBe(10);
    expect(snapMinutes(16)).toBe(20);
    expect(snapMinutes(16, 15)).toBe(15);
  });
});
