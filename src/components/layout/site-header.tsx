"use client";

import { useCallback, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumn, Grid3x3, Hourglass, LayoutGrid, Settings, Target, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNavActive } from "@/lib/nav";
import { Wordmark } from "@/components/layout/logo-mark";
import { ConnectionBadge } from "@/features/offline/components/connection-badge";
import { buttonVariants } from "@/components/ui/button";
import { Avatar } from "@/features/profile/components/avatar";
import { AppMenu, type MenuProfile } from "@/components/layout/app-menu";

/**
 * `prefetch: true` fetches the whole page ahead, so the tab opens at once. Only for pages that are cheap to render;
 * Progress and Tables run many queries, so they prefetch just their loading screen (the default).
 */
const links = [
  { href: "/", label: "Practice", icon: Target, prefetch: true },
  { href: "/progress", label: "Progress", icon: ChartNoAxesColumn, prefetch: undefined },
  // "Screen time" does not fit a phone tab (six share the width), so the tab bar says "Time" and keeps the full name for screen readers.
  { href: "/screen-time", label: "Screen time", short: "Time", icon: Hourglass, prefetch: true },
  { href: "/tables", label: "Tables", icon: Grid3x3, prefetch: undefined },
  { href: "/settings", label: "Settings", icon: Settings, prefetch: true },
] as const;

/**
 * Inside a nav link: while its page is still loading, marks the link as the one just tapped (`data-pending` on this
 * element, styled by the link's `has-[[data-pending]]:` classes), so the tap answers at once even on a slow network.
 */
function TabPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden data-pending={pending || undefined} className="hidden" />;
}

/**
 * The Menu's state: open, closing (sliding out) or closed. `close` slides it out (at once for reduced motion), `done` removes it.
 * Both are stable, so the menu's effects do not re-run on every render.
 */
function useMenu() {
  const [state, setState] = useState<"closed" | "open" | "closing">("closed");
  const close = useCallback(() => setState((s) => (s !== "open" ? s : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "closed" : "closing")), []);
  const done = useCallback(() => setState("closed"), []);
  const open = useCallback(() => setState("open"), []);
  return { state, isOpen: state === "open", open, close, done };
}

/** Where the tab bar is shown: phones only, for signed-in or guest visitors, never on the focus-view practice screen or the auth screens. */
export function showsMobileNav(pathname: string, viewer: "user" | "guest" | null) {
  return viewer !== null && !/^\/(practice\/\d+|play|login|signup)$/.test(pathname);
}

/** Height of the tab bar without the device's bottom inset; other bottom-fixed UI offsets itself by this much. */
export const MOBILE_NAV_HEIGHT = "3.75rem";

/** The live practice screen: a focus view with no header, sidebar or tab bar. */
const isFocusView = (pathname: string) => /^\/(practice\/\d+|play)$/.test(pathname);

/**
 * Which navigation chrome a page has: none (focus view), the sidebar and tab bar, the phone top bar (only the home
 * screen keeps it once there is navigation), or the plain header of the auth screens. Pages with the same chrome have the same key.
 */
function chromeKey(pathname: string, viewer: "user" | "guest" | null) {
  if (isFocusView(pathname)) return "focus";
  if (!showsMobileNav(pathname, viewer)) return "header";
  return pathname === "/" ? "nav+bar" : "nav";
}

/**
 * The page area. When a navigation changes the chrome around it (the sidebar goes for the practice screen, the
 * phone top bar comes and goes with the home screen), a page box that stayed would slide by the chrome's size: a
 * layout shift. Keyed by the chrome, the next page mounts in its place instead, already where it belongs.
 */
export function Main({ viewer, children }: { viewer: "user" | "guest" | null; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <main key={chromeKey(pathname, viewer)} id="main" className="flex-1">
      {children}
    </main>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center rounded-md" aria-label="Synapse home">
      <Wordmark />
    </Link>
  );
}

export function SiteHeader({ viewer, avatar }: { viewer: "user" | "guest" | null; avatar?: string }) {
  const pathname = usePathname();

  // The live practice screen is a focus view: no navigation to distract from the question.
  if (isFocusView(pathname)) return null;

  // Visitors with neither an account nor guest mode only see the login and sign-up screens, so there is nothing to navigate to.
  // The same goes for a guest who opens those screens to sign up: they keep the compact header the screens are sized for.
  const onAuthScreen = pathname === "/login" || pathname === "/signup";
  const showNav = viewer !== null && !onAuthScreen;
  const profileActive = pathname.startsWith("/profile");

  // On phones only the home screen keeps the top bar; every other page is a plain screen above the tab bar.
  const hideOnPhone = showNav && pathname !== "/";

  return (
    <>
    {hideOnPhone && <div data-chrome aria-hidden className="sm:hidden" style={{ height: "env(safe-area-inset-top)" }} />}
    <header data-chrome className={cn("sticky top-0 z-50 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)]", showNav && "sm:hidden", hideOnPhone && "max-sm:hidden")}>
      <div className="container flex h-14 items-center justify-between gap-4">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-3">
          {/* From `sm` up the links live in the left sidebar (SideNav); on phones they are the tab bar at the bottom (MobileNav). */}
          <ConnectionBadge />
          {viewer === "guest" && !onAuthScreen && (
            <>
              <Link
                href="/profile"
                aria-label="Profile"
                aria-current={profileActive ? "page" : undefined}
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), profileActive && "bg-accent text-foreground")}
              >
                <UserRound className="size-4" />
              </Link>
              <span
                className="hidden rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground sm:inline"
                title="Your progress is saved in this browser only"
              >
                Guest
              </span>
              <Link href="/signup" className={buttonVariants({ size: "sm" })}>
                Sign up
              </Link>
            </>
          )}
          {viewer === "user" && (
            <Link
              href="/profile"
              aria-label="Profile"
              aria-current={profileActive ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                profileActive && "bg-accent text-foreground"
              )}
            >
              {avatar ? <Avatar id={avatar} className="size-7 pointer-coarse:size-8" /> : <UserRound className="size-4" />}
            </Link>
          )}
        </div>
      </div>
    </header>
    </>
  );
}

/** Left sidebar for tablets and desktops: logo, the main links with their icons, and the visitor at the bottom. Phones use the tab bar instead. */
export function SideNav({ viewer, avatar, profile = null }: { viewer: "user" | "guest" | null; avatar?: string; profile?: MenuProfile | null }) {
  const pathname = usePathname();
  const menu = useMenu();
  if (!showsMobileNav(pathname, viewer) || viewer === null) return null;
  const profileActive = pathname.startsWith("/profile");

  return (
    <aside data-chrome className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col border-r border-border bg-background py-5 sm:flex">
      <div className="px-5 pb-6">
        <Logo />
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-3">
        {links.map(({ href, label, icon: Icon, prefetch }) => {
          const active = isNavActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              prefetch={prefetch}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-xl border-2 px-3.5 font-label text-[13px] uppercase tracking-wide transition-colors",
                active
                  ? "border-brand bg-card font-bold text-brand"
                  : "border-transparent font-semibold text-muted-foreground has-[[data-pending]]:bg-card has-[[data-pending]]:text-brand [@media(hover:hover)]:hover:bg-card [@media(hover:hover)]:hover:text-foreground"
              )}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={active ? 2.4 : 2} aria-hidden />
              {label}
              <TabPending />
            </Link>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={menu.isOpen}
          onClick={menu.open}
          className="flex h-11 items-center gap-3 rounded-xl border-2 border-transparent px-3.5 font-label text-[13px] font-semibold uppercase tracking-wide text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-card [@media(hover:hover)]:hover:text-foreground"
        >
          <LayoutGrid className="size-[18px] shrink-0" aria-hidden />
          Menu
        </button>
      </nav>
      {menu.state !== "closed" && <AppMenu viewer={viewer} profile={profile} closing={menu.state === "closing"} onClose={menu.close} onDone={menu.done} />}
      <div className="space-y-2 px-3 pt-3">
        <ConnectionBadge />
        <Link
          href="/profile"
          aria-current={profileActive ? "page" : undefined}
          className={cn(
            "flex h-11 items-center gap-3 rounded-xl border-2 px-3 font-label text-[13px] font-semibold uppercase tracking-wide transition-colors",
            profileActive ? "border-brand bg-card text-brand" : "border-transparent text-muted-foreground [@media(hover:hover)]:hover:bg-card [@media(hover:hover)]:hover:text-foreground"
          )}
        >
          {viewer === "user" && avatar ? <Avatar id={avatar} className="size-6" /> : <UserRound className="size-[18px] shrink-0" aria-hidden />}
          <span className="truncate">{viewer === "guest" ? "Guest" : "Profile"}</span>
        </Link>
        {viewer === "guest" && (
          <Link href="/signup" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
            Sign up
          </Link>
        )}
      </div>
    </aside>
  );
}

/** Bottom tab bar for phones, in the style of a native app: an icon over a label, with a pill behind the current one. */
export function MobileNav({ viewer, profile = null }: { viewer: "user" | "guest" | null; profile?: MenuProfile | null }) {
  const pathname = usePathname();
  const menu = useMenu();
  if (!showsMobileNav(pathname, viewer) || viewer === null) return null;

  return (
    <>
      {/* Keeps the end of every page clear of the fixed bar. */}
      <div data-chrome aria-hidden className="sm:hidden" style={{ height: `calc(${MOBILE_NAV_HEIGHT} + env(safe-area-inset-bottom))` }} />
      <nav
        data-chrome
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <ul className="grid grid-cols-6" style={{ height: MOBILE_NAV_HEIGHT }}>
          {links.map((link) => {
            const { href, label, icon: Icon, prefetch } = link;
            const short = "short" in link ? link.short : undefined;
            const active = !menu.isOpen && isNavActive(href, pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={prefetch}
                  aria-current={active ? "page" : undefined}
                  onClick={menu.done}
                  className={cn(
                    "group flex h-full flex-col items-center justify-center gap-1 font-label text-[11px] transition-colors",
                    active ? "font-semibold text-brand" : "font-medium text-muted-foreground has-[[data-pending]]:text-brand"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-8 w-14 place-items-center rounded-xl transition-transform duration-200 group-active:scale-90"
                    )}
                  >
                    <Icon className={cn("size-5 transition-transform duration-200", active && "scale-110")} strokeWidth={active ? 2.4 : 2} />
                  </span>
                  {short ? (
                    <>
                      <span aria-hidden>{short}</span>
                      <span className="sr-only">{label}</span>
                    </>
                  ) : (
                    label
                  )}
                  <TabPending />
                </Link>
              </li>
            );
          })}
          <li>
            {/* The menu opens over the page and the tab bar stays, so this same tab (now an ×) closes it. */}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={menu.isOpen}
              onClick={menu.isOpen ? menu.close : menu.open}
              className={cn("group flex h-full w-full flex-col items-center justify-center gap-1 font-label text-[11px] transition-colors", menu.isOpen ? "font-semibold text-brand" : "font-medium text-muted-foreground")}
            >
              <span className={cn("grid h-8 w-14 place-items-center rounded-xl transition-[transform,background-color] duration-200 group-active:scale-90", menu.isOpen && "bg-brand text-brand-foreground")}>
                {menu.isOpen ? <X className="size-5" strokeWidth={2.6} /> : <LayoutGrid className="size-5" />}
              </span>
              Menu
            </button>
          </li>
        </ul>
      </nav>
      {menu.state !== "closed" && <AppMenu viewer={viewer} profile={profile} closing={menu.state === "closing"} onClose={menu.close} onDone={menu.done} />}
    </>
  );
}
