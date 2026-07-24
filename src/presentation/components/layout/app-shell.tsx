import { AppHeader } from "@/presentation/components/layout/app-header";
import { AppSidebar } from "@/presentation/components/layout/app-sidebar";

type AppShellProps = {
  children: React.ReactNode;
};

export function AppShell({ children }: AppShellProps) {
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
