import type { Metadata } from "next";
import "./globals.css";
import { currentActor } from "@/lib/auth/session";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { AppThemeProvider } from "@/components/ui/app-theme-provider";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
export const metadata: Metadata = {
  title: { default: "Cultura Platform", template: "%s | Cultura Platform" },
  description: "Eventos, lugares y experiencias culturales.",
  metadataBase: new URL(process.env.AUTH_URL ?? "http://localhost:3000"),
  icons: { icon: "/icon.svg" },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "Cultura Platform",
  },
  twitter: {
    card: "summary_large_image",
  },
};
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const actor = await currentActor();
  return (
    <html lang="es">
      <body>
        <AppRouterCacheProvider>
          <AppThemeProvider>
            <AuthSessionProvider>
              <a href="#contenido" className="skip-link">
                Saltar al contenido
              </a>
              <SiteHeader userId={actor?.id} />
              <div id="contenido" tabIndex={-1}>
                {children}
              </div>
              <SiteFooter signedIn={Boolean(actor)} />
            </AuthSessionProvider>
          </AppThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
