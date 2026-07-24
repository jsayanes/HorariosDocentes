"use client";

import { useEffect, useState } from "react";

import { DEFAULT_THEME, type AppTheme } from "@/config/colors";
import { ThemeContext } from "@/design-system/theme/theme-context";

type ThemeProviderProps = {
  children: React.ReactNode;
  initialTheme?: AppTheme;
};

export function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<AppTheme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
