import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { parseBanner, type BannerId } from "@/features/profile/lib/profile";

/** A band from `from` at the top left to `to`, each mixed into the card colour so it suits light and dark mode. */
const band = (from: string, to: string): CSSProperties => ({
  background: `linear-gradient(135deg, color-mix(in oklab, ${from} 70%, var(--card)), color-mix(in oklab, ${to} 40%, var(--card)))`,
});

const BANNERS: Record<BannerId, { label: string; style: CSSProperties }> = {
  // The original band: a soft glow of the brand colour.
  brand: {
    label: "Lime",
    style: {
      background:
        "radial-gradient(120% 140% at 0% 0%, color-mix(in oklab, var(--brand) 38%, transparent), transparent 60%), linear-gradient(135deg, color-mix(in oklab, var(--brand) 18%, var(--card)), var(--card))",
    },
  },
  ocean: { label: "Ocean", style: band("#0ea5e9", "#4f46e5") },
  grape: { label: "Grape", style: band("#8b5cf6", "#d946ef") },
  sunset: { label: "Sunset", style: band("#f97316", "#e11d48") },
  ember: { label: "Ember", style: band("#f59e0b", "#dc2626") },
  forest: { label: "Forest", style: band("#10b981", "#0d9488") },
  rose: { label: "Rose", style: band("#f43f5e", "#ec4899") },
  night: { label: "Night", style: band("#334155", "#1e1b4b") },
};

export const bannerLabel = (id: string): string => BANNERS[parseBanner(id)].label;

/** The colour band behind the profile picture. `className` sets its size. Decorative. */
export function ProfileBanner({ id, className }: { id: string; className?: string }) {
  return <div aria-hidden className={cn(className)} style={BANNERS[parseBanner(id)].style} />;
}
