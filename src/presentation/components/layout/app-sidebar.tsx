"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { APP_CONFIG } from "@/config/constants";
import { ROUTES } from "@/config/routes";
import { cn } from "@/lib/utils";
import { navigationGroups } from "@/presentation/navigation/navigation";

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
      <div className="flex min-h-20 items-center gap-3 border-b border-sidebar-border px-5">
        <div className="relative grid size-11 place-items-center overflow-hidden rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
          <GraduationCap className="size-5" aria-hidden="true" />
          <span className="absolute bottom-0 left-0 h-1 w-full bg-primary" />
        </div>
        <div className="min-w-0">
          <Link
            href={ROUTES.home}
            className="flex min-h-11 items-center rounded-md text-sm font-bold tracking-tight focus-visible:outline-offset-4"
          >
            {APP_CONFIG.name}
          </Link>
          <p className="text-xs text-sidebar-foreground/60">Espacio personal</p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 px-3 py-5" aria-label="Navegación principal">
        {navigationGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-caption font-semibold uppercase tracking-overline text-sidebar-foreground/45">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-offset-2",
                        active
                          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                          : "text-sidebar-foreground/72 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4.5 shrink-0",
                          active
                            ? "text-sidebar-primary-foreground"
                            : "text-sidebar-foreground/52 group-hover:text-sidebar-accent-foreground",
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-3 rounded-2xl border border-sidebar-border bg-sidebar-accent/65 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge className="bg-success text-success-foreground">Preparado</Badge>
          <Sparkles
            className="size-4 text-sidebar-primary"
            aria-hidden="true"
          />
        </div>
        <p className="mt-3 text-sm font-semibold">Base visual activa</p>
        <p className="mt-1 text-xs leading-5 text-sidebar-foreground/62">
          Los datos de esta pantalla son demostrativos.
        </p>
      </div>
    </aside>
  );
}
