"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Gift, Grid3x3, Settings, Target, UserRound, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACCENT } from "@/lib/accent";
import { Avatar } from "@/features/profile/components/avatar";
import { useLocalStore } from "@/features/auth/components/viewer-provider";
import { loadRatings } from "@/features/rating/lib/storage";
import { useWallet } from "@/features/rewards/components/use-wallet";
import { formatCoins } from "@/features/rewards/components/coin-icon";
import { useScrollLock } from "@/components/layout/use-play-focus";
import { usePhoneBack } from "@/components/common/use-phone-back";

export interface MenuProfile {
  name: string;
  username: string | null;
  avatar: string;
}

/** A tile's colour: one of the app's accents, with near-black ink on top. */
const tint = (hex: string): CSSProperties => ({ backgroundColor: hex });

function Tile({ href, color, title, className, children, onNavigate }: { href: string; color: string; title: string; className?: string; children?: ReactNode; onNavigate: () => void }) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      style={tint(color)}
      className={cn(
        "group relative isolate flex overflow-hidden rounded-3xl p-4 text-neutral-950 shadow-card transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:hover)]:hover:-translate-y-0.5",
        className
      )}
    >
      <span className="relative z-10 font-display text-[2.1rem] uppercase leading-[0.85] tracking-wide min-[420px]:text-[2.6rem]">{title}</span>
      {children}
    </Link>
  );
}

/** A big symbol tucked into a tile's corner, cut off by the edge. */
function Corner({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return <Icon aria-hidden strokeWidth={2.2} className={cn("absolute -bottom-3 -right-3 size-24 rotate-[-12deg] opacity-90 transition-transform duration-200 group-hover:rotate-0", className)} />;
}

/** A rising line under the Progress title: decoration only, not data. */
function RisingLine() {
  return (
    <svg aria-hidden viewBox="0 0 160 90" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-1/2 w-full">
      <path d="M0 78 L22 70 L38 74 L58 56 L76 60 L98 38 L116 42 L138 20 L160 12 V90 H0Z" fill="#000" fillOpacity="0.12" />
      <path d="M0 78 L22 70 L38 74 L58 56 L76 60 L98 38 L116 42 L138 20 L160 12" fill="none" stroke="#0a0a0a" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A small multiplication grid for the Tables tile. */
function MiniGrid() {
  return (
    <span aria-hidden className="absolute bottom-3 right-3 grid rotate-[-8deg] grid-cols-3 gap-1 transition-transform duration-200 group-hover:rotate-0">
      {[1, 2, 3, 2, 4, 6, 3, 6, 9].map((n, i) => (
        <span key={i} className={cn("grid size-5 place-items-center rounded-[5px] font-sans text-[10px] font-bold min-[420px]:size-6 min-[420px]:text-[11px]", i === 4 ? "bg-neutral-950 text-white" : "bg-white/75")}>
          {n}
        </span>
      ))}
    </span>
  );
}

/** Three fanned cards with a shortcut on each, for the Tips & Tricks tile. */
function TipCards() {
  const cards = [
    { text: "5²", tone: "bg-[#FFD60A]", turn: "-rotate-[14deg] translate-x-2" },
    { text: "%", tone: "bg-[#C4B5FD]", turn: "-rotate-[4deg] translate-x-0" },
    { text: "×11", tone: "bg-white", turn: "rotate-[8deg] -translate-x-2" },
  ];
  return (
    <span aria-hidden className="absolute -bottom-7 right-0 flex transition-transform duration-200 group-hover:-translate-y-1">
      {cards.map((c) => (
        <span key={c.text} className={cn("-ml-5 grid h-16 w-12 origin-bottom place-items-start justify-center rounded-lg border-2 border-neutral-950 pt-2 font-sans text-sm font-extrabold italic shadow-sm", c.tone, c.turn)}>
          {c.text}
        </span>
      ))}
    </span>
  );
}

const pill = "relative z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-neutral-950 px-2.5 py-1 font-label text-[11px] font-bold uppercase tracking-wider text-white";

/**
 * The full-screen menu behind the "Menu" tab: the profile across the top, then a tile for each part of the app. On phones it slides
 * up above the tab bar (which stays, so the same tab closes it) and back down when closed; from `sm` up it is a panel over a dimmed
 * page. `onClose` asks to close (the owner then sets `closing`, and `onDone` follows when the slide-out ends); following a link
 * calls `onDone` at once, as the next page takes over.
 */
export function AppMenu({
  viewer,
  profile,
  closing,
  onClose,
  onDone,
}: {
  viewer: "user" | "guest";
  profile: MenuProfile | null;
  closing: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const store = useLocalStore();
  const { balance, ready } = useWallet();
  // Read once, as the menu opens (it only ever renders in the browser, after a tap): reading it after mount would
  // redraw the panel in the middle of its slide.
  const [topRating] = useState<number | null>(() => {
    if (!store) return null;
    const values = Object.values(loadRatings(store));
    return values.length > 0 ? Math.max(...values) : null;
  });
  const panel = useRef<HTMLDivElement>(null);
  useScrollLock();
  // The phone's back closes the menu, as on a native sheet, instead of leaving the page under it.
  usePhoneBack(closing ? null : onClose);

  // Focus moves into the menu while it is open and back to whatever opened it afterwards; Escape closes it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // Without preventScroll the browser scrolls to show the focused panel, which jolts it mid-slide.
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const name = viewer === "guest" ? "Guest" : (profile?.name ?? "Your profile");

  return (
    <div
      className="fixed inset-x-0 top-0 bottom-[calc(3.75rem+1px+env(safe-area-inset-bottom))] z-[60] overflow-hidden sm:inset-0 sm:grid sm:place-items-center sm:p-6"
      onClick={onClose}
    >
      {/* The dim is a layer of its own, behind the panel: fading it never fades the panel, which slides fully opaque. */}
      <div aria-hidden className={cn("absolute inset-0 bg-black/60", closing ? "menu-backdrop-out" : "menu-backdrop-in")} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) onDone();
        }}
        className={cn(closing ? "menu-out" : "menu-in", "relative h-full overflow-y-auto overscroll-contain bg-background px-4 pb-6 pt-[max(0.75rem,env(safe-area-inset-top))] outline-none sm:h-auto sm:max-h-full sm:w-full sm:max-w-xl sm:rounded-[2rem] sm:border sm:border-border sm:p-6")}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-3xl uppercase tracking-wide">Menu</h2>
          <button type="button" onClick={onClose} aria-label="Close menu" className="grid size-11 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <X className="size-5" />
          </button>
        </div>

        {/* The profile card: a coloured band with the avatar overlapping it. */}
        <Link
          href={viewer === "guest" ? "/signup" : "/profile"}
          onClick={onDone}
          className="group relative block overflow-hidden rounded-3xl bg-card shadow-card transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <div aria-hidden className="menu-band h-20" style={{ "--band": ACCENT.exponents } as CSSProperties} />
          <div className="flex items-end justify-between gap-3 px-5 pb-4">
            <div className="-mt-10 min-w-0">
              <span className="grid size-20 place-items-center overflow-hidden rounded-full border-4 border-card bg-secondary">
                {viewer === "user" && profile ? <Avatar id={profile.avatar} className="size-full" /> : <UserRound className="size-9 text-muted-foreground" />}
              </span>
              <p className="mt-2 truncate text-xl font-bold">{name}</p>
              <p className="truncate text-sm text-muted-foreground">{viewer === "guest" ? "Sign up to keep your progress on every device" : profile?.username ? `@${profile.username}` : "View your profile"}</p>
            </div>
            <span className="mb-1 grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground transition-transform duration-150 group-hover:translate-x-0.5">
              <ChevronRight className="size-6" strokeWidth={2.6} />
            </span>
          </div>
        </Link>

        <nav aria-label="Menu" className="mt-4 grid grid-cols-2 gap-3">
          <Tile href="/progress" color={ACCENT.percentage} title="Progress" className="row-span-2 flex-col items-start gap-3" onNavigate={onDone}>
            <span className={pill}>▲ {topRating !== null ? `Rating ${topRating}` : "Rating"}</span>
            <RisingLine />
          </Tile>
          <Tile href="/tips" color={ACCENT.sprintduel} title="Tips & Tricks" className="h-[7.5rem] flex-col items-start" onNavigate={onDone}>
            <TipCards />
          </Tile>
          <Tile href="/tables" color={ACCENT.fraction} title="Tables" className="h-[7.5rem]" onNavigate={onDone}>
            <MiniGrid />
          </Tile>
          <Tile href="/" color={ACCENT.multiplication} title="Practice" className="col-span-2 h-[5.5rem] items-center" onNavigate={onDone}>
            <Corner icon={Target} className="-bottom-5 right-4 size-24" />
          </Tile>
          <Tile href="/rewards" color={ACCENT.addition} title="Rewards" className="h-[7.5rem] flex-col items-start justify-between" onNavigate={onDone}>
            <span className={pill}>{ready ? `${formatCoins(balance)} coins` : "Coins"}</span>
            <Corner icon={Gift} className="size-20" />
          </Tile>
          <Tile href="/settings" color={ACCENT.square} title="Settings" className="h-[7.5rem] flex-col items-start" onNavigate={onDone}>
            <Corner icon={Settings} className="size-20" />
          </Tile>
        </nav>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Grid3x3 aria-hidden className="size-3.5" /> Every game is on the Practice screen.
        </p>
      </div>
    </div>
  );
}
