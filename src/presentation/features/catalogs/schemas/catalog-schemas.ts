import { z } from "zod";

const requiredName = z.string().trim().min(1, "El nombre es obligatorio.");
const optionalText = z.string().trim().max(24, "Máximo 24 caracteres.").optional().or(z.literal(""));
const optionalColor = z.string().trim().regex(/^$|^#[0-9a-fA-F]{6}$/, "Ingresá un color hexadecimal válido.");

export const academicYearSchema = z.object({
  name: requiredName,
  year: z.coerce.number().int("El año debe ser entero.").min(2000, "Ingresá un año razonable.").max(2100, "Ingresá un año razonable."),
  active: z.boolean(),
});
export const locationSchema = z.object({ name: requiredName });
export const institutionSchema = z.object({ name: requiredName, abbreviation: optionalText, locationId: z.string().min(1, "Seleccioná una localidad."), color: optionalColor });
export const subjectSchema = z.object({ name: requiredName, abbreviation: optionalText, color: optionalColor });
export const groupSchema = z.object({ name: requiredName, institutionId: z.string().min(1, "Seleccioná una institución."), subjectId: z.string().optional(), color: optionalColor, active: z.boolean() });
export const timeSlotSchema = z.object({ name: requiredName, startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora válida."), endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora válida."), order: z.coerce.number().int("El orden debe ser entero.").min(0, "El orden no puede ser negativo."), active: z.boolean() }).refine((value) => value.startTime < value.endTime, { message: "La hora final debe ser posterior a la inicial.", path: ["endTime"] });

export type AcademicYearForm = z.input<typeof academicYearSchema>;
export type LocationForm = z.input<typeof locationSchema>;
export type InstitutionForm = z.input<typeof institutionSchema>;
export type SubjectForm = z.input<typeof subjectSchema>;
export type GroupForm = z.input<typeof groupSchema>;
export type TimeSlotForm = z.input<typeof timeSlotSchema>;
