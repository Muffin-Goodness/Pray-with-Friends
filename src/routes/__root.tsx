import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { AppShell, StoreHydration } from "@/components/layout/app-shell";
import { ShareImageHost } from "@/components/prayer/share-image-dialog";
import { EditHistoryHost } from "@/components/prayer/edit-history";
import { StreakResetHost } from "@/components/dove/streak-reset-card";
import { Toaster } from "sonner";
import { ThemeBoot } from "@/components/theme/theme-toggle";
import { THEME_BOOT } from "@/lib/theme";
import { TEXT_SIZE_BOOT } from "@/lib/text-size";
import appCss from "../styles.css?url";

const APP_NAME = "Pray with Friends";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" },
      { title: APP_NAME },
      { name: "description", content: "One prayer can change everything. Read prayers from the Body. Lift your own when you’re ready." },
      { name: "theme-color", content: "#4FA3D9" },
      { name: "apple-mobile-web-app-title", content: "Pray with Friends" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preload", as: "image", href: "/dove-3d-restyle-proposed.png" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  component: Root,
});

function Root() {
  return (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_BOOT}${TEXT_SIZE_BOOT}` }} />
        <HeadContent />
      </head>
      <body className="bg-bg text-cream">
        <ThemeBoot />
        <PreviewHostBridge />
        <AuthProvider>
          <StoreHydration />
          <AppShell>
            <Outlet />
          </AppShell>
          <ShareImageHost />
          <EditHistoryHost />
          <StreakResetHost />
          <Toaster
            theme="dark"
            position="bottom-center"
            mobileOffset={{ bottom: "calc(var(--mobile-nav-height) + 12px)" }}
            toastOptions={{
              className: "font-sans",
              style: {
                background: "var(--px-toast-bg, var(--color-bg))",
                color: "var(--px-toast-fg, var(--color-cream))",
                border: "var(--px-toast-border, none)",
                borderRadius: "999px",
              },
            }}
          />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}
