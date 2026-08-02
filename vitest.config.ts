import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      include: [
        "src/domain/**/*.ts",
        "src/application/schedule/use-cases/**/*.ts",
        "src/infrastructure/memory/memory-schedule-repository.ts",
        "src/presentation/features/schedule/components/base-class-form.tsx",
        "src/presentation/features/schedule/components/weekly-move-form.tsx",
        "src/presentation/features/schedule/components/weekly-cancellation-form.tsx",
        "src/presentation/features/schedule/components/weekly-extra-class-form.tsx",
        "src/presentation/features/schedule/base-schedule.tsx",
        "src/presentation/features/schedule/schedule-schemas.ts",
        "src/application/auth/**/*.ts",
        "src/infrastructure/supabase/**/*.ts",
        "src/components/auth/cloud-auth-form.tsx",
      ],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/domain/**/index.ts",
        "src/domain/**/types.ts",
        "src/domain/**/repository.ts",
        "src/domain/shared/branded-id.ts",
        "src/domain/shared/clock.ts",
        "src/domain/shared/id-generator.ts",
      ],
      reporter: ["text", "html", "json-summary"],
      thresholds: {
        statements: 90,
        branches: 85,
        functions: 90,
        lines: 90,
      },
    },
  },
});
