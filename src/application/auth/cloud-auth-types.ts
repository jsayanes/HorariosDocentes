export type CloudAuthUser = { id: string; email: string | null };
export type CloudAuthState = { status: "loading" } | { status: "anonymous" } | { status: "authenticated"; user: CloudAuthUser } | { status: "error"; message: string };
