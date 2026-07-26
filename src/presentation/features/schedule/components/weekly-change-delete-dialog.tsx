"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export type WeeklyChangeDeletionOperation = "move" | "cancellation" | "extra";

export type WeeklyChangeDeletionDetail = {
  label: string;
  value: string;
};

type WeeklyChangeDeleteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  operation: WeeklyChangeDeletionOperation;
  title: string;
  description: string;
  details: readonly WeeklyChangeDeletionDetail[];
  confirmLabel: string;
  onConfirm: () => Promise<boolean>;
  pending: boolean;
  error?: string;
};

export function WeeklyChangeDeleteDialog({
  open,
  onOpenChange,
  operation,
  title,
  description,
  details,
  confirmLabel,
  onConfirm,
  pending,
  error,
}: WeeklyChangeDeleteDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <dl className="grid gap-2 rounded-lg border bg-muted/40 p-3 text-sm" aria-label={`Detalle de ${operation}`}>
          {details.map((detail) => (
            <div key={detail.label} className="grid gap-0.5 sm:grid-cols-[8rem_1fr] sm:gap-2">
              <dt className="font-medium text-foreground">{detail.label}</dt>
              <dd className="text-muted-foreground">{detail.value}</dd>
            </div>
          ))}
        </dl>
        {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                void onConfirm();
              }}
            >
              {pending ? "Procesando…" : confirmLabel}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
