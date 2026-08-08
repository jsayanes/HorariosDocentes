import { z } from "zod";

const dayOfWeek = z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"], { message: "Seleccioná un día válido." });
const requiredId = (message: string) => z.string().trim().min(1, message);
const optionalColor = z.string().trim().regex(/^$|^#[0-9a-fA-F]{6}$/, "Ingresá un color hexadecimal válido.");
const optionalNotes = z.string().trim().max(500, "Máximo 500 caracteres.").optional();
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora válida.");
const validRange = (value: { startTime: string; endTime: string }) => value.startTime < value.endTime;
const splitMode = z.enum(["single", "fixed", "custom", "breaks"]);
const splitMinutes = z.coerce.number().int().min(1).max(480);
const rangeError = { message: "La hora final debe ser posterior a la inicial.", path: ["endTime"] };

export const baseClassFormSchema = z.object({
  academicYearId: requiredId("Seleccioná un año lectivo."), dayOfWeek,
  timeSlotId: requiredId("Seleccioná una franja."), groupId: requiredId("Seleccioná un grupo."),
  startTime: localTime, endTime: localTime,
  color: optionalColor, notes: optionalNotes,
  splitMode: splitMode.default("single"), splitMinutes: splitMinutes.optional(), breakMinutes: splitMinutes.optional(),
}).refine(validRange, rangeError);

export const weeklyMoveFormSchema = z.object({ dayOfWeek, timeSlotId: requiredId("Seleccioná una franja."), startTime: localTime, endTime: localTime, notes: optionalNotes }).refine(validRange, rangeError);
export const weeklyCancellationFormSchema = z.object({ notes: optionalNotes });
export const weeklyExtraClassFormSchema = z.object({
  dayOfWeek,
  timeSlotId: requiredId("Seleccioná una franja."),
  startTime: localTime,
  endTime: localTime,
  groupId: requiredId("Seleccioná un grupo."),
  subjectId: requiredId("Seleccioná una materia."),
  institutionId: requiredId("Seleccioná una institución."),
  color: optionalColor,
  notes: optionalNotes,
  splitMode: splitMode.default("single"), splitMinutes: splitMinutes.optional(), breakMinutes: splitMinutes.optional(),
}).refine(validRange, rangeError);
export const weeklyChangeFormSchema = weeklyMoveFormSchema;
export type BaseClassFormValues = z.input<typeof baseClassFormSchema>;
export type WeeklyMoveFormValues = z.input<typeof weeklyMoveFormSchema>;
export type WeeklyCancellationFormValues = z.input<typeof weeklyCancellationFormSchema>;
export type WeeklyExtraClassFormValues = z.input<typeof weeklyExtraClassFormSchema>;
