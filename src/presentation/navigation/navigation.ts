import {
  BookOpenText,
  Building2,
  CalendarDays,
  CalendarRange,
  Clock3,
  LayoutDashboard,
  MapPin,
  Settings2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "@/config/routes";

export type NavigationItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
};

export type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

export const navigationGroups: NavigationGroup[] = [
  {
    label: "Vista general",
    items: [
      {
        href: ROUTES.home,
        label: "Resumen",
        description: "Estado de la semana",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "Planificación",
    items: [
      {
        href: ROUTES.planner,
        label: "Planificador",
        description: "Semana seleccionada",
        icon: CalendarDays,
      },
      {
        href: ROUTES.baseSchedule,
        label: "Horario base",
        description: "Organización habitual",
        icon: CalendarRange,
      },
    ],
  },
  {
    label: "Organización",
    items: [
      {
        href: ROUTES.institutions,
        label: "Instituciones",
        description: "Centros educativos",
        icon: Building2,
      },
      {
        href: ROUTES.subjects,
        label: "Materias",
        description: "Asignaturas dictadas",
        icon: BookOpenText,
      },
      {
        href: ROUTES.groups,
        label: "Grupos",
        description: "Cursos y salones",
        icon: UsersRound,
      },
      {
        href: ROUTES.locations,
        label: "Localidades",
        description: "Ubicaciones de referencia",
        icon: MapPin,
      },
      {
        href: ROUTES.timeSlots,
        label: "Franjas horarias",
        description: "Bloques configurables",
        icon: Clock3,
      },
    ],
  },
  {
    label: "Sistema",
    items: [
      {
        href: ROUTES.settings,
        label: "Configuración",
        description: "Preferencias generales",
        icon: Settings2,
      },
    ],
  },
];
