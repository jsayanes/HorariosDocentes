import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { isPublicScheduleCache, type PublicScheduleCache } from "@/presentation/providers/public-schedule-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const storagePath = join(process.env.PLANIFICADOR_LAN_DATA_DIR ?? process.cwd(), ".local-data", "public-schedule.json");

const noStoreHeaders = {
  "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
};

export async function GET() {
  return Response.json(await readPublicSchedule(), { headers: noStoreHeaders });
}

export async function PUT(request: Request) {
  const value: unknown = await request.json().catch(() => null);
  if (!isPublicScheduleCache(value)) {
    return Response.json({ error: "La proyección pública no es válida." }, { status: 400, headers: noStoreHeaders });
  }

  await writePublicSchedule(value);
  return new Response(null, { status: 204, headers: noStoreHeaders });
}

async function readPublicSchedule(): Promise<PublicScheduleCache | null> {
  try {
    const value: unknown = JSON.parse(await readFile(storagePath, "utf8"));
    return isPublicScheduleCache(value) ? value : null;
  } catch {
    return null;
  }
}

async function writePublicSchedule(value: PublicScheduleCache): Promise<void> {
  await mkdir(dirname(storagePath), { recursive: true });
  const temporaryPath = `${storagePath}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(value), "utf8");
  await rename(temporaryPath, storagePath);
}
