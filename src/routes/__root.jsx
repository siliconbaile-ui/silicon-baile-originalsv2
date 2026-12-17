import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";
import SiliconShell from "@/components/silicon/SiliconShell";
import { AstraTheme, themeInit } from "@/components/silicon/AstraTheme";

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SiliconBaile Originals" },
      { name: "description", content: "Startup Network 2027: startups, radio y mesas de conversación. Prototipo con datos de ejemplo." },
    ],
    // No icon link: the platform adds the app's logo when serving.
    links: [
      { rel: "stylesheet", href: appCss },
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/mfa"];

function RootComponent() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <AuthProvider>
      {AUTH_PATHS.includes(path) ? <Outlet /> : <SiliconShell><Outlet /></SiliconShell>}
      <Toaster />
    </AuthProvider>
  );
}

// The document. There is no index.html: the server renders <html> from here.
function RootDocument({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <HeadContent />
      </head>
      {/* data-react-root: the builder's preview bridge looks for #root and falls back to this. */}
      <body data-react-root="true">
        <AstraTheme>{children}</AstraTheme>
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}
