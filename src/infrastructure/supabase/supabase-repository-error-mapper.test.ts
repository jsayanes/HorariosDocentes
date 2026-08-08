import { describe, expect, it } from "vitest";
import { mapSupabaseRepositoryError } from "./supabase-repository-error-mapper";

describe("mapSupabaseRepositoryError", () => {
  it("normaliza restricciones sin filtrar SQL", () => {
    const error = mapSupabaseRepositoryError("saveBaseClass", {
      code: "23503", message: "insert violates foreign key constraint schedule_secret", details: "internal",
    });
    expect(error.code).toBe("REPOSITORY_ERROR");
    expect(error.message).toBe("No pudimos guardar los cambios. Probá nuevamente.");
    expect(JSON.stringify(error.details)).toContain("23503");
    expect(JSON.stringify(error.details)).not.toContain("schedule_secret");
  });

  it("normaliza red y errores desconocidos", () => {
    const error = mapSupabaseRepositoryError("getSnapshot", new Error("token privado"));
    expect(JSON.stringify(error.details)).toContain("SUPABASE_REQUEST_FAILED");
    expect(JSON.stringify(error.details)).not.toContain("token privado");
  });

  it("no filtra secretos ni detalles internos de Supabase o PostgreSQL", () => {
    const privateValues = [
      "select * from private_schedule_records",
      "weekly_changes_user_id_fkey",
      "access-token-very-private",
      "refresh-token-very-private",
      "password-very-private",
      "anon-key-very-private",
      "service-role-very-private",
      "00000000-0000-0000-0000-foreign-user",
      '{"weekly_changes":["payload-private"]}',
    ];
    const error = mapSupabaseRepositoryError("deleteWeekChanges", {
      code: "42501",
      message: privateValues.join(" | "),
      details: privateValues.join(" | "),
      hint: privateValues.join(" | "),
    });
    const publicValue = JSON.stringify({ message: error.message, details: error.details });
    expect(error.code).toBe("REPOSITORY_ERROR");
    for (const privateValue of privateValues) expect(publicValue).not.toContain(privateValue);
  });

  it.each(["23502", "ETIMEDOUT", "AbortError", "network-failure", "unknown-code"])(
    "usa una categoría segura para %s",
    (code) => {
      const error = mapSupabaseRepositoryError("saveLocation", { code, message: "dato privado" });
      expect(JSON.stringify(error.details)).toContain("SUPABASE_REQUEST_FAILED");
      expect(JSON.stringify(error.details)).not.toContain("dato privado");
    },
  );
});
