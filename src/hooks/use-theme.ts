"use client";

import { useContext } from "react";

import { ThemeContext } from "@/design-system/theme/theme-context";

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme debe utilizarse dentro de ThemeProvider.");
  }

  return context;
}
