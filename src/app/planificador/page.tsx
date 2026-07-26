import { Suspense } from "react";

import { SchedulePlanner } from "@/presentation/features/schedule/schedule-planner";

export default function PlannerPage() {
  return (
    <Suspense fallback={null}>
      <SchedulePlanner />
    </Suspense>
  );
}
