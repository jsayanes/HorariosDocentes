import { Badge } from "@/components/ui/badge";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
};

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? (
          <Badge
            variant="outline"
            className="mb-3 border-primary/20 bg-primary/5 text-primary"
          >
            {eyebrow}
          </Badge>
        ) : null}
        <h1 className="text-balance text-3xl font-bold tracking-display text-foreground sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-pretty text-base leading-7 text-muted-foreground">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] shrink-0 flex-wrap items-center justify-end gap-2 rounded-2xl border bg-background/95 p-2 shadow-xl backdrop-blur-xl sm:bottom-6 sm:right-6">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
