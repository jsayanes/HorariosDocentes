import type { CloudAuthUser } from "./cloud-auth-types";
export interface CloudAuthPort { getCurrentUser(): Promise<CloudAuthUser | null>; signIn(email: string, password: string): Promise<CloudAuthUser>; signUp(email: string, password: string): Promise<CloudAuthUser | null>; signOut(): Promise<void>; onAuthStateChange(listener: (user: CloudAuthUser | null) => void): () => void; }
