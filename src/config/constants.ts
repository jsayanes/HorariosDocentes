export const APP_CONFIG = {
  name: "Planificador Docente",
  description:
    "Organizá el horario base y los cambios semanales de tu actividad docente.",
  locale: "es",
  headerTitle: "Panel docente",
  headerDescription: "Una vista clara para ordenar tu semana",
} as const;

export const UI_CONFIG = {
  minimumTouchTargetPx: 44,
  tooltipDelayMs: 250,
  supportedAcademicYears: ["2025", "2026", "2027"],
  defaultAcademicYear: "2026",
} as const;
