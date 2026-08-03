"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CloudAuthService } from "@/application/auth/cloud-auth-service";
import type { CloudAuthProvider } from "@/application/auth/cloud-auth-port";
import type { CloudAuthState } from "@/application/auth/cloud-auth-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupabaseAuthAdapter } from "@/infrastructure/supabase/supabase-auth-adapter";

const schema = z.object({
  email: z.string().trim().min(1, "El correo es obligatorio.").email("Ingresá un correo válido."),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres."),
});
type Values = z.input<typeof schema>;
type Props = { auth?: CloudAuthService; onAuthenticated?: () => void; notifyOnRestore?: boolean };

function createDefaultAuth(): CloudAuthService {
  return new CloudAuthService(new SupabaseAuthAdapter());
}

export function CloudAuthForm({ auth, onAuthenticated, notifyOnRestore = true }: Props) {
  const [defaultAuth] = useState<CloudAuthService>(() => auth ?? createDefaultAuth());
  const service = auth ?? defaultAuth;
  const [state, setState] = useState<CloudAuthState>({ status: "loading" });
  const [registerMode, setRegisterMode] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [providerLoading, setProviderLoading] = useState<CloudAuthProvider | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
    shouldFocusError: true,
  });
  const busy = form.formState.isSubmitting || signingOut || providerLoading !== null;

  useEffect(() => {
    let active = true;
    void service.restore().then((value) => { if (active) { setState(value); if (notifyOnRestore && value.status === "authenticated") onAuthenticated?.(); } });
    const cleanup = service.subscribe((value) => { if (active) setState(value); });
    return () => { active = false; cleanup(); };
  }, [service, onAuthenticated, notifyOnRestore]);

  async function submit(value: Values) {
    setState({ status: "anonymous" });
    const next = registerMode
      ? await service.signUp(value.email.trim(), value.password)
      : await service.signIn(value.email.trim(), value.password);
    setState(next);
    if (next.status === "authenticated") onAuthenticated?.();
  }

  async function signOut() {
    setSigningOut(true);
    setState(await service.signOut());
    setSigningOut(false);
  }

  async function signInWithProvider(provider: CloudAuthProvider) {
    setProviderLoading(provider);
    try {
      await service.signInWithProvider(provider);
    } catch {
      setState({ status: "error", message: "No pudimos completar la autenticación. Revisá tus datos e intentá de nuevo." });
      setProviderLoading(null);
    }
  }

  if (state.status === "loading") return <p role="status" aria-live="polite">Recuperando sesión cloud…</p>;
  if (state.status === "authenticated") {
    return <section aria-label="Sesión cloud">
      <p>Sesión iniciada como {state.user.email ?? "usuario autenticado"}.</p>
      <Button disabled={signingOut} aria-busy={signingOut} onClick={() => void signOut()}>
        {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </Button>
    </section>;
  }
  const generalErrorId = "cloud-auth-general-error";
  return <form className="grid gap-4" onSubmit={(event) => { void form.handleSubmit(submit)(event); }} noValidate>
    <h1>{registerMode ? "Crear cuenta cloud" : "Iniciar sesión cloud"}</h1>
    <div className="grid gap-2 sm:grid-cols-2" aria-label="Acceso con proveedor externo">
      <Button type="button" variant="outline" disabled={busy} aria-busy={providerLoading === "google"} onClick={() => void signInWithProvider("google")}>
        {providerLoading === "google" ? "Redirigiendo a Google…" : "Continuar con Google"}
      </Button>
      <Button type="button" variant="outline" disabled={busy} aria-busy={providerLoading === "github"} onClick={() => void signInWithProvider("github")}>
        {providerLoading === "github" ? "Redirigiendo a GitHub…" : "Continuar con GitHub"}
      </Button>
    </div>
    <p className="text-center text-xs text-muted-foreground">o usá correo y contraseña</p>
    <div>
      <Label htmlFor="cloud-email">Correo</Label>
      <Input id="cloud-email" type="email" autoComplete="email" aria-invalid={!!form.formState.errors.email}
        aria-describedby={form.formState.errors.email ? "cloud-email-error" : undefined} {...form.register("email")} />
      {form.formState.errors.email && <p id="cloud-email-error" role="alert">{form.formState.errors.email.message}</p>}
    </div>
    <div>
      <Label htmlFor="cloud-password">Contraseña</Label>
      <Input id="cloud-password" type="password" autoComplete={registerMode ? "new-password" : "current-password"}
        aria-invalid={!!form.formState.errors.password} aria-describedby={form.formState.errors.password ? "cloud-password-error" : undefined}
        {...form.register("password")} />
      {form.formState.errors.password && <p id="cloud-password-error" role="alert">{form.formState.errors.password.message}</p>}
    </div>
    {state.status === "error" && <p id={generalErrorId} role="alert" aria-live="assertive">{state.message}</p>}
    <Button type="submit" disabled={busy} aria-busy={busy}>{busy ? "Procesando…" : registerMode ? "Crear cuenta" : "Iniciar sesión"}</Button>
    <Button type="button" variant="outline" disabled={busy} onClick={() => { setRegisterMode((value) => !value); setState({ status: "anonymous" }); }}>
      {registerMode ? "Ya tengo cuenta" : "Crear cuenta"}
    </Button>
  </form>;
}
