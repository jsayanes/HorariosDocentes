export const ROUTES = {
  home: "/",
  planner: "/planificador",
  baseSchedule: "/horario-base",
  institutions: "/instituciones",
  subjects: "/materias",
  groups: "/grupos",
  locations: "/localidades",
  timeSlots: "/franjas-horarias",
  settings: "/configuracion",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
