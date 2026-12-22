import { FreshOnReturn } from "@/components/layout/fresh-on-return";

/**
 * Wraps every top-level screen. Each opening eases in with a short fade (no slide, so nothing shifts) and starts fresh,
 * also when Next.js shows a screen it kept hidden (see `FreshOnReturn`).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <FreshOnReturn depth={1}>
      <div className="animate-in fade-in duration-150">{children}</div>
    </FreshOnReturn>
  );
}
