import Link from "next/link";
import { ArrowLeft, Construction, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROUTES } from "@/config/routes";
import { PageHeader } from "@/presentation/components/layout/page-header";

type FeaturePlaceholderProps = {
  title: string;
  description: string;
  icon: LucideIcon;
  nextStep: string;
};

export function FeaturePlaceholder({
  title,
  description,
  icon: Icon,
  nextStep,
}: FeaturePlaceholderProps) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Vista preliminar"
        title={title}
        description={description}
      />

      <Card className="border-0 shadow-card">
        <CardContent className="grid min-h-placeholder place-items-center py-12">
          <div className="mx-auto max-w-lg text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-3xl bg-secondary text-secondary-foreground">
              <Icon className="size-7" aria-hidden="true" />
            </div>
            <Badge variant="outline" className="mt-6">
              <Construction data-icon="inline-start" aria-hidden="true" />
              Funcionalidad pendiente
            </Badge>
            <CardHeader className="px-0 pb-0">
              <CardTitle className="text-xl">
                La estructura visual ya está preparada
              </CardTitle>
              <CardDescription className="mx-auto max-w-md text-sm leading-6">
                {nextStep} Esta pantalla se conectará a datos y casos de uso en
                una fase posterior.
              </CardDescription>
            </CardHeader>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="mt-7 min-h-11 px-4"
            >
              <Link href={ROUTES.home}>
                <ArrowLeft data-icon="inline-start" aria-hidden="true" />
                Volver al resumen
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
