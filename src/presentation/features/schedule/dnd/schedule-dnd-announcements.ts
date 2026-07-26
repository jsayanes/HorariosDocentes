import type { EffectiveClass, ScheduleShift } from "@/domain/schedule/types";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";

export type AnnouncedScheduleClass = {
  status: EffectiveClass["status"];
  dayOfWeek: EffectiveClass["dayOfWeek"];
  timeSlot: { startTime: string; endTime: string; shift: ScheduleShift; periodLabel: string };
  subject: { name: string };
  group: { name: string };
};

const shiftLabels: Record<ScheduleShift, string> = { morning: "mañana", intershift: "interturno", afternoon: "tarde", evening: "nocturno" };

function position(dayOfWeek: EffectiveClass["dayOfWeek"], timeSlot: { startTime: string; endTime: string; shift: ScheduleShift; periodLabel: string }) {
  const day = DAYS_OF_WEEK.find((item) => item.value === dayOfWeek)?.label.toLowerCase() ?? "el día seleccionado";
  return `${day}, turno ${shiftLabels[timeSlot.shift]}, módulo ${timeSlot.periodLabel}, de ${timeSlot.startTime} a ${timeSlot.endTime}`;
}

function subject(value: AnnouncedScheduleClass) {
  return value.subject.name;
}

export function buildDragStartAnnouncement(value: AnnouncedScheduleClass) {
  const group = value.group.name ? `, grupo ${value.group.name}` : "";
  return `Comenzaste a mover ${subject(value)}${group}, desde ${position(value.dayOfWeek, value.timeSlot)}. Usá las flechas para elegir destino, Espacio para soltar y Escape para cancelar.`;
}

export function buildDragOverAnnouncement(dayOfWeek: EffectiveClass["dayOfWeek"], timeSlot: { startTime: string; endTime: string; shift: ScheduleShift; periodLabel: string }) {
  return `Destino ${position(dayOfWeek, timeSlot)}.`;
}

export function buildOutsideAnnouncement() { return "Fuera de una zona válida."; }
export function buildDragCancelAnnouncement(value: AnnouncedScheduleClass) { return `Movimiento cancelado. ${subject(value)} permanece en ${position(value.dayOfWeek, value.timeSlot)}.`; }
export function buildSavingAnnouncement(value: AnnouncedScheduleClass) { return value.status === "extra" ? `Guardando clase extraordinaria de ${subject(value)}.` : `Guardando movimiento de ${subject(value)}.`; }
export function buildSuccessAnnouncement(value: AnnouncedScheduleClass, dayOfWeek: EffectiveClass["dayOfWeek"], timeSlot: { startTime: string; endTime: string; shift: ScheduleShift; periodLabel: string }) { return value.status === "extra" ? `La clase extraordinaria de ${subject(value)} se movió correctamente a ${position(dayOfWeek, timeSlot)}.` : `${subject(value)} se movió correctamente a ${position(dayOfWeek, timeSlot)}.`; }
export function buildOverlapAnnouncement(value: AnnouncedScheduleClass) { return `No se pudo mover ${subject(value)} porque el destino se superpone con otra clase. La clase permanece en su posición anterior.`; }
export function buildRepositoryErrorAnnouncement(value: AnnouncedScheduleClass) { return value.status === "extra" ? `No se pudo guardar la clase extraordinaria de ${subject(value)}. La clase permanece en su posición anterior. Podés intentarlo nuevamente.` : `No se pudo guardar el movimiento de ${subject(value)}. La clase permanece en su posición anterior. Podés intentarlo nuevamente.`; }
export function buildIgnoredAnnouncement(reason: "same-cell" | "invalid-destination" | "not-movable") { return reason === "same-cell" ? "La clase ya se encuentra en ese horario. No se realizaron cambios." : reason === "invalid-destination" ? "Destino no válido. No se realizaron cambios." : "Este elemento no se puede mover."; }
