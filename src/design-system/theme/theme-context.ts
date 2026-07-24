"use client";

import { createContext } from "react";

import type { AppTheme } from "@/config/colors";

export type ThemeContextValue = {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);
