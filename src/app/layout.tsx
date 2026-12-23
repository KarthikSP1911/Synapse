import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Bebas_Neue, Geist_Mono, Montserrat, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Main, MobileNav, SideNav, SiteHeader } from "@/components/layout/site-header";
import { NativeFeel } from "@/components/layout/native-feel";
import { InstallPrompt } from "@/features/offline/components/install-prompt";
import { ServiceWorkerRegister } from "@/features/offline/components/service-worker-register";
import { ViewerProvider } from "@/features/auth/components/viewer-provider";
import { SyncManager } from "@/features/offline/components/sync-manager";
import { WalletManager } from "@/features/rewards/components/wallet-manager";
import { FloatingTimer } from "@/features/timer/components/floating-timer";
import { ScreenTimeTracker } from "@/features/screentime/components/screen-time-tracker";
import { getViewer } from "@/features/auth/server/auth";
import type { ViewerInfo } from "@/features/offline/lib/local-store";

// Fonts follow Matiks: Nunito Sans for text, Montserrat for small labels, Bebas Neue for headlines.
const nunitoSans = Nunito_Sans({ variable: "--font-nunito-sans", subsets: ["latin"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bebasNeue = Bebas_Neue({ variable: "--font-bebas-neue", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "Synapse · Mental maths practice", template: "%s · Synapse" },
  description:
    "Build mental-maths speed with adaptive practice in multiplication, percentages, fractions and squares, plus spaced repetition and detailed progress tracking.",
  applicationName: "Synapse",
  appleWebApp: { capable: true, title: "Synapse", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // No pinch or double-tap zoom, like a native app (iOS ignores this; NativeFeel blocks its pinch gesture).
  maximumScale: 1,
  userScalable: false,
  // Lets the layout extend under notches; the safe-area insets in globals.css keep content clear of them.
  viewportFit: "cover",
  // Lets the browser paint a dark canvas from the system setting before the stylesheet and theme script load.
  colorScheme: "dark",
  themeColor: "#171717",
};

/**
 * Chromium announces that the app is installable (`beforeinstallprompt`) once, and often before React has
 * hydrated. This script runs first, keeps the event, and tells the install banner when it arrives.
 */
// It also marks the installed app (`html.standalone`, see "Native feel" in globals.css) before the first paint.
const captureInstallPrompt = `if(matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches||navigator.standalone)document.documentElement.classList.add("standalone");window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__mathzInstallEvent=e;window.dispatchEvent(new Event("mathz:installable"))});`;

/**
 * The document itself is the same for everyone, so it is prerendered. Everything that depends on who is looking (the
 * navigation, the viewer context every page reads, the device managers) needs the login cookie, so it renders inside
 * <Suspense> in `AppFrame`. On a full page load that part streams in right after the shell; client navigations never
 * re-render this layout, so they only wait for the page itself (whose own static shell is prefetched).
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${nunitoSans.variable} ${montserrat.variable} ${geistMono.variable} ${bebasNeue.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <Script id="capture-install-prompt" strategy="beforeInteractive">
            {captureInstallPrompt}
          </Script>
          <NativeFeel />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
          >
            Skip to content
          </a>
          <Suspense fallback={<div className="min-h-dvh flex-1" />}>
            <AppFrame>{children}</AppFrame>
          </Suspense>
        </ThemeProvider>
        {/* Vercel Web Analytics (page views) and Speed Insights (real-user performance); both only send data from a Vercel deployment. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

async function AppFrame({ children }: { children: React.ReactNode }) {
  // The header only needs to know whether anyone is signed in or playing as a guest. If the database is
  // unreachable the page itself reports the problem; the shell should still render.
  const viewer = await getViewer().catch(() => null);
  const profile = viewer?.kind === "user" ? { name: viewer.user.displayName ?? viewer.user.username ?? "Your profile", username: viewer.user.username, avatar: viewer.user.avatar } : null;
  const viewerInfo: ViewerInfo = viewer?.kind === "user" ? { kind: "user", userId: viewer.user.id } : viewer?.kind === "guest" ? { kind: "guest" } : { kind: null };

  return (
    <ViewerProvider viewer={viewerInfo}>
      <div className="flex min-h-dvh flex-1 flex-col sm:flex-row">
        <SideNav viewer={viewer?.kind ?? null} avatar={viewer?.kind === "user" ? viewer.user.avatar : undefined} profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col">
          <SiteHeader viewer={viewer?.kind ?? null} avatar={viewer?.kind === "user" ? viewer.user.avatar : undefined} />
          <Main viewer={viewer?.kind ?? null}>{children}</Main>
          <MobileNav viewer={viewer?.kind ?? null} profile={profile} />
        </div>
      </div>
      <InstallPrompt />
      <ServiceWorkerRegister />
      <SyncManager />
      <WalletManager />
      <FloatingTimer />
      <ScreenTimeTracker />
    </ViewerProvider>
  );
}
