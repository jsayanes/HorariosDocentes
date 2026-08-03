import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "uy.edu.planificadordocente",
  appName: "Planificador Docente",
  webDir: "mobile-shell",
  server: {
    // La carcasa local sólo redirige al sitio publicado; los datos siguen en Vercel y Supabase.
    allowNavigation: [
      "horarios-docentes-six.vercel.app",
      "*.vercel.app",
      "*.supabase.co",
    ],
  },
};

export default config;
