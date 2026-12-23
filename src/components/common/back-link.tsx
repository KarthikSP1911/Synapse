"use client";

import type { ComponentProps, MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isPreviousEntry } from "@/lib/back-navigation";

/**
 * A link back to where the player came from (see `lib/back-navigation`): it steps back through the history when the
 * page before is `href`, and otherwise replaces this page with `href`, so the phone's back never returns here.
 */
export function BackLink({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, "href" | "replace"> & { href: string }) {
  const router = useRouter();
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    // A new tab or window, or a handler that took over: leave it to the browser.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (isPreviousEntry(href)) {
      event.preventDefault();
      router.back();
    }
  };
  return <Link href={href} replace onClick={handle} {...props} />;
}

/** The same for code: go back to `href` the way `BackLink` does. */
export function useBackTo(): (href: string) => void {
  const router = useRouter();
  return (href: string) => (isPreviousEntry(href) ? router.back() : router.replace(href));
}
