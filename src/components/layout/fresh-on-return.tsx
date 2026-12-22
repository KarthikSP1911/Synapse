"use client";

import { Fragment, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** The first `depth` parts of a path: the part of the address one route segment at this level stands for. */
export function pathPrefix(pathname: string, depth: number): string {
  return pathname.split("/").filter(Boolean).slice(0, depth).join("/");
}

/**
 * Makes a screen start fresh every time it is opened, as it always did.
 *
 * With Cache Components, Next.js no longer unmounts the screen you leave: it keeps the last few hidden (React
 * `<Activity>`) and shows them again, state and all, when you come back. The games and the practice screen were written
 * for a fresh start on each visit (they read the device's saved state when they mount), so a kept copy could show a
 * finished game or an old session. This wrapper keeps the speed (the page's code and data are already there) but
 * remounts its contents when its screen becomes visible again.
 *
 * It sits in a `template.tsx`, one per route level that has more than one screen below it. `depth` is that level: 1 for
 * the root template (`/games`, `/progress`, ...), 2 for `src/app/games/template.tsx` (`/games/sudoku`, ...), and so on.
 */
/*
 * Refs are read during render here on purpose: `hidden` is set when Next hides the screen (an effect cleanup) and must be
 * read in the very render that shows it again, before anything commits. State would only catch up a render later, after
 * the kept copy had been shown and its effects had run. Bumping `generation` twice in a discarded render only produces
 * another fresh key, so the result is the same.
 */
/* eslint-disable react-hooks/refs */
export function FreshOnReturn({ depth, children }: { depth: number; children: React.ReactNode }) {
  // The React Compiler must leave this alone: it would memoise the render that reads the refs.
  "use no memo";
  // Re-renders on every navigation, hidden or not, which is what lets it notice coming back into view.
  const here = pathPrefix(usePathname(), depth);
  const own = useRef(here);
  const hidden = useRef(false);
  const generation = useRef(0);

  // Effects are torn down when Next hides the screen and set up again when it is shown.
  useLayoutEffect(() => {
    hidden.current = false;
    return () => {
      hidden.current = true;
    };
  }, []);

  // Coming back into view: new contents in the same render, so the kept copy is never shown or run again.
  if (hidden.current && here === own.current) {
    hidden.current = false;
    generation.current += 1;
  }

  return <Fragment key={generation.current}>{children}</Fragment>;
}
/* eslint-enable react-hooks/refs */
