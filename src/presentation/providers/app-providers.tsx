"use client";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_THEME } from "@/config/colors";
import { UI_CONFIG } from "@/config/constants";
import { ThemeProvider } from "@/design-system/theme/theme-provider";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";

type AppProvidersProps = {
  children: React.ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ThemeProvider initialTheme={DEFAULT_THEME}>
      <TooltipProvider delayDuration={UI_CONFIG.tooltipDelayMs}>
        <PrototypeDataProvider>
          {children}
          <Toaster />
        </PrototypeDataProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
