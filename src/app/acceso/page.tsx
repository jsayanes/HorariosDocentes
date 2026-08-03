import { Suspense } from "react";

import { SharedScheduleAccess } from "@/presentation/features/sharing/shared-schedule-access";

export default function SharedSchedulePage() {
  return <Suspense fallback={null}><SharedScheduleAccess /></Suspense>;
}
