import { z } from "zod";

const dayOfWeek = z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"], { message: "Seleccioná un día válido." });
const requiredId = (message: string) => z.string().trim().min(1, message);
const optionalColor = z.string().trim().regex(/^$|^#[0-9a-fA-F]{6}$/, "Ingresá un color hexadecimal válido.");
const optionalNotes = z.string().trim().max(500, "Máximo 500 caracteres.").optional();

export const baseClassFormSchema = z.object({
  academicYearId: requiredId("Seleccioná un año lectivo."), dayOfWeek,
  timeSlotId: requiredId("Seleccioná una franja."), groupId: requiredId("Seleccioná un grupo."),
  color: optionalColor, notes: optionalNotes,
});

export const weeklyMoveFormSchema = z.object({ dayOfWeek, timeSlotId: requiredId("Seleccioná una franja."), notes: optionalNotes });
export const weeklyCancellationFormSchema = z.object({ notes: optionalNotes });
export const weeklyExtraClassFormSchema = baseClassFormSchema.pick({ dayOfWeek: true, timeSlotId: true, groupId: true, color: true, notes: true }).extend({ subjectId: requiredId("Seleccioná una materia."), institutionId: requiredId("Seleccioná una institución.") });
export const weeklyChangeFormSchema = weeklyMoveFormSchema;
export type BaseClassFormValues = z.input<typeof baseClassFormSchema>;
export type WeeklyMoveFormValues = z.input<typeof weeklyMoveFormSchema>;
export type WeeklyCancellationFormValues = z.input<typeof weeklyCancellationFormSchema>;
export type WeeklyExtraClassFormValues = z.input<typeof weeklyExtraClassFormSchema>;
