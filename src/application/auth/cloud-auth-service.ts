import type { CloudAuthPort, CloudAuthProvider } from "./cloud-auth-port";
import type { CloudAuthState } from "./cloud-auth-types";
const safeMessage = "No pudimos completar la autenticación. Revisá tus datos e intentá de nuevo.";
export class CloudAuthService {
  constructor(private readonly auth: CloudAuthPort) {}
  async restore(): Promise<CloudAuthState> { try { const user = await this.auth.getCurrentUser(); return user ? { status: "authenticated", user } : { status: "anonymous" }; } catch { return { status: "error", message: safeMessage }; } }
  async signIn(email: string, password: string): Promise<CloudAuthState> { try { return { status: "authenticated", user: await this.auth.signIn(email, password) }; } catch { return { status: "error", message: safeMessage }; } }
  async signInWithProvider(provider: CloudAuthProvider): Promise<void> { try { await this.auth.signInWithProvider(provider); } catch { throw new Error(safeMessage); } }
  async signUp(email: string, password: string): Promise<CloudAuthState> { try { const user = await this.auth.signUp(email, password); return user ? { status: "authenticated", user } : { status: "anonymous" }; } catch { return { status: "error", message: safeMessage }; } }
  async signOut(): Promise<CloudAuthState> { try { await this.auth.signOut(); return { status: "anonymous" }; } catch { return { status: "error", message: safeMessage }; } }
  subscribe(listener: (state: CloudAuthState) => void): () => void { return this.auth.onAuthStateChange((user) => listener(user ? { status: "authenticated", user } : { status: "anonymous" })); }
}
