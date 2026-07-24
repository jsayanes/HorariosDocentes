import type { Metadata } from "next";
import { Geist } from "next/font/google";

import { DEFAULT_THEME } from "@/config/colors";
import { APP_CONFIG } from "@/config/constants";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { AppProviders } from "@/presentation/providers/app-providers";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: APP_CONFIG.name,
    template: `%s · ${APP_CONFIG.name}`,
  },
  description: APP_CONFIG.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang={APP_CONFIG.locale}
      data-theme={DEFAULT_THEME}
      className={`${geistSans.variable} antialiased`}
    >
      <body>
        <a
          href="#contenido-principal"
          className="sr-only z-100 min-h-11 min-w-11 bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:rounded-lg"
        >
          Saltar al contenido principal
        </a>
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
