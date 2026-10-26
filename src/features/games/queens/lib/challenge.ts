import { parseRegions } from "./grid";
import { countSolutions } from "./solver";

/**
 * The verdict of a board challenge: "fine" (well formed, exactly one solution), "broken" (well formed, but no solution or several),
 * or "invalid" (not a board at all). The browser asks this to decide the answer it shows, and the server asks it again before it pays
 * a bonus, so a device cannot claim a broken board it does not have.
 */
export type BoardVerdict = "fine" | "broken" | "invalid";

export function boardVerdict(regions: string): BoardVerdict {
  const board = parseRegions(regions);
  if (board === null) return "invalid";
  return countSolutions(board) === 1 ? "fine" : "broken";
}
