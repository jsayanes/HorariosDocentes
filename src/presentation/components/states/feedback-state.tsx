import { AlertTriangle, Inbox, LoaderCircle, SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

type FeedbackStateProps = {
  kind: "loading" | "empty" | "error" | "no-results" | "blocked";
  title?: string;
  description?: string;
  onRetry?: () => void;
};

const defaults = {
  loading: { title: "Cargando información", description: "Estamos preparando tus datos locales.", icon: LoaderCircle },
  empty: { title: "Todavía no hay datos", description: "Agregá el primer registro para comenzar.", icon: Inbox },
  error: { title: "No pudimos cargar la información", description: "Intentá nuevamente sin perder tus cambios.", icon: AlertTriangle },
  "no-results": { title: "No encontramos resultados", description: "Probá con otra búsqueda.", icon: SearchX },
  blocked: { title: "Acción bloqueada", description: "Ya existe una clase en ese día y franja.", icon: AlertTriangle },
} as const;

export function FeedbackState({ kind, title, description, onRetry }: FeedbackStateProps) {
  const value = defaults[kind];
  const Icon = value.icon;
  return (
    <div
      className="grid min-h-56 place-items-center rounded-2xl border border-dashed bg-muted/30 p-6 text-center"
      role={kind === "error" || kind === "blocked" ? "alert" : "status"}
      aria-live={kind === "error" || kind === "blocked" ? "assertive" : "polite"}
    >
      <div className="max-w-sm">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-background text-muted-foreground shadow-sm">
          <Icon className={kind === "loading" ? "size-5 animate-spin" : "size-5"} aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold">{title ?? value.title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description ?? value.description}</p>
        {onRetry ? <Button className="mt-4" variant="outline" onClick={onRetry}>Reintentar</Button> : null}
      </div>
    </div>
  );
}
