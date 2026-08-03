import { PublicSchedule } from "@/presentation/features/schedule/public-schedule";
import { connection } from "next/server";

export default async function Home() {
  await connection();

  return <PublicSchedule />;
}
