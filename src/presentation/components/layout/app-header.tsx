import { Badge } from "@/components/ui/badge";
import { APP_CONFIG } from "@/config/constants";
import { MobileNavigation } from "@/presentation/components/layout/mobile-navigation";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/92 backdrop-blur-xl">
      <div className="flex h-16 min-w-0 items-center gap-3 px-page">
        <MobileNavigation />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {APP_CONFIG.headerTitle}
          </p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {APP_CONFIG.headerDescription}
          </p>
        </div>
        <Badge
          variant="outline"
          className="hidden border-primary/20 bg-primary/5 text-primary sm:inline-flex"
        >
          Prototipo visual
        </Badge>
        <div
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-sm"
          aria-label="Perfil de demostración"
        >
          PD
        </div>
      </div>
    </header>
  );
}
