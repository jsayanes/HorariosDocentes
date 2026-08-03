"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { AppHeader } from "@/presentation/components/layout/app-header";
import { AppSidebar } from "@/presentation/components/layout/app-sidebar";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

type AppShellProps = {
  children: React.ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { editing, loading, requestEditing, snapshot } = usePrototypeData();
  const isPublicSchedule = pathname === "/";
  const isSharedSchedule = pathname === "/acceso";
  const isOnboarding = pathname === "/comenzar";

  useEffect(() => {
    if (!isPublicSchedule && !isSharedSchedule && !editing && !loading) requestEditing();
  }, [editing, isPublicSchedule, isSharedSchedule, loading, requestEditing]);

  useEffect(() => {
    if (!editing || loading || isPublicSchedule || isSharedSchedule || isOnboarding || !snapshot) return;
    const accountHasNoScheduleData =
      snapshot.academicYears.length === 0 &&
      snapshot.locations.length === 0 &&
      snapshot.institutions.length === 0 &&
      snapshot.subjects.length === 0 &&
      snapshot.groups.length === 0 &&
      snapshot.timeSlots.length === 0 &&
      snapshot.baseClasses.length === 0;
    if (accountHasNoScheduleData) router.replace("/comenzar");
  }, [editing, isOnboarding, isPublicSchedule, isSharedSchedule, loading, router, snapshot]);

  if (!editing) {
    return isPublicSchedule || isSharedSchedule
      ? <main id="contenido-principal" className="min-h-dvh w-full">{children}</main>
      : <main id="contenido-principal" className="grid min-h-dvh place-items-center p-6" role="status">Abriendo edición protegida…</main>;
  }

  if (isOnboarding) {
    return <main id="contenido-principal" className="min-h-dvh w-full">{children}</main>;
  }

  return (
    <div className="min-h-screen lg:app-shell-grid lg:grid">
      <AppSidebar />
      <div className="min-w-0">
        <AppHeader />
        <main
          id="contenido-principal"
          className="mx-auto w-full max-w-app px-page py-6 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
