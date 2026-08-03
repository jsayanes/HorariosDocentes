import type { CloudAuthPort, CloudAuthProvider } from "@/application/auth/cloud-auth-port";
import type { CloudAuthUser } from "@/application/auth/cloud-auth-types";
import { createBrowserSupabaseClient } from "./supabase-client";
import type { User } from "@supabase/supabase-js";

type SupabaseUser = Pick<User, "id" | "email">;
type AuthFailure = { message: string } | null;
type UserResult = { data: { user: SupabaseUser | null }; error: AuthFailure };
type SignOutResult = { error: AuthFailure };
type OAuthResult = { data: { url: string | null }; error: AuthFailure };

/** Superficie mínima de supabase-js que necesita el adaptador. */
export type SupabaseAuthClient = {
  auth: {
    getUser(): Promise<UserResult>;
    signInWithPassword(credentials: { email: string; password: string }): Promise<UserResult>;
    signInWithOAuth(credentials: { provider: CloudAuthProvider; options: { redirectTo: string } }): Promise<OAuthResult>;
    signUp(credentials: { email: string; password: string }): Promise<UserResult>;
    signOut(): Promise<SignOutResult>;
    onAuthStateChange(listener: (event: string, session: { user: SupabaseUser } | null) => void): {
      data: { subscription: { unsubscribe(): void } };
    };
  };
};

export class CloudAuthenticationError extends Error {
  constructor() {
    super("No pudimos completar la autenticación. Revisá tus datos e intentá de nuevo.");
    this.name = "CloudAuthenticationError";
  }
}

const mapUser = (user: SupabaseUser): CloudAuthUser => ({ id: user.id, email: user.email ?? null });

function throwSafeAuthenticationError(): never {
  throw new CloudAuthenticationError();
}

/** Adapta sólo las operaciones de Auth; nunca expone ni persiste tokens. */
export class SupabaseAuthAdapter implements CloudAuthPort {
  constructor(private readonly client: SupabaseAuthClient = createBrowserSupabaseClient()) {}

  async getCurrentUser(): Promise<CloudAuthUser | null> {
    const { data, error } = await this.client.auth.getUser();
    if (error) return throwSafeAuthenticationError();
    return data.user ? mapUser(data.user) : null;
  }

  async signIn(email: string, password: string): Promise<CloudAuthUser> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) return throwSafeAuthenticationError();
    return mapUser(data.user);
  }

  async signInWithProvider(provider: CloudAuthProvider): Promise<void> {
    const { data, error } = await this.client.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error || !data.url) return throwSafeAuthenticationError();
  }

  async signUp(email: string, password: string): Promise<CloudAuthUser | null> {
    const { data, error } = await this.client.auth.signUp({ email, password });
    if (error) return throwSafeAuthenticationError();
    return data.user ? mapUser(data.user) : null;
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) return throwSafeAuthenticationError();
  }

  onAuthStateChange(listener: (user: CloudAuthUser | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(session?.user ? mapUser(session.user) : null);
    });
    return () => data.subscription.unsubscribe();
  }
}
