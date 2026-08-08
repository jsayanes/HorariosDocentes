import { describe, expect, it } from "vitest";

import { createEmailShareUrl, createWhatsAppShareUrl } from "./schedule-share-client";

describe("enlaces de invitación de horario", () => {
  const invitation = "https://horarios.example.test/acceso?token=token-seguro";

  it("prepara un enlace de WhatsApp con el acceso de solo lectura", () => {
    const url = new URL(createWhatsAppShareUrl(invitation));

    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toContain(invitation);
    expect(url.searchParams.get("text")).toContain("horario planificado");
  });

  it("prepara un enlace de WhatsApp específico para el horario base", () => {
    const url = new URL(createWhatsAppShareUrl(invitation, "base"));

    expect(url.searchParams.get("text")).toContain("horario base");
  });

  it("prepara un correo sin revelar datos distintos del enlace", () => {
    const url = new URL(createEmailShareUrl(invitation));

    expect(url.protocol).toBe("mailto:");
    expect(url.searchParams.get("subject")).toBe("Acceso a mi horario planificado");
    expect(url.searchParams.get("body")).toContain(invitation);
  });
});
