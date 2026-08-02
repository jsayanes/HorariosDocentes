export type SupabasePublicEnvironment = { url: string; anonKey: string };
type PublicEnvironment = Readonly<Record<string, string | undefined>>;

export function readSupabasePublicEnvironment(environment: PublicEnvironment = process.env): SupabasePublicEnvironment | null {
  const url = environment.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = environment.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
