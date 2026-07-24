export const SUPPORTED_THEMES = ["light"] as const;

export type AppTheme = (typeof SUPPORTED_THEMES)[number];

export const DEFAULT_THEME: AppTheme = "light";
export {
  CLASS_TEXT_COLOR_DARK,
  CLASS_TEXT_COLOR_LIGHT,
  DEFAULT_CLASS_COLOR,
} from "@/domain/schedule/color-constants";

/**
 * Referencias semánticas para APIs que necesiten colores fuera de Tailwind.
 * Los valores reales viven exclusivamente en src/styles/tokens.css.
 */
export const COLOR_TOKENS = {
  background: "var(--background)",
  foreground: "var(--foreground)",
  primary: "var(--primary)",
  success: "var(--success)",
  warning: "var(--warning)",
  destructive: "var(--destructive)",
} as const;
