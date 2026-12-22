import { SKILL_META, SKILL_ORDER } from "@/features/skills/lib/meta";
import { skillHref } from "@/features/skills/lib/routes";
import type { AccentId } from "@/lib/accent";

export const CATEGORY_IDS = ["math", "memory", "puzzle", "strategy"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];
export const isCategoryId = (value: unknown): value is CategoryId => CATEGORY_IDS.includes(value as CategoryId);

export type GameId = "mindsprint" | "recall" | "sudoku" | "game2048" | "queens" | "zip" | "patches" | "nback" | "minesweeper" | "gomoku" | "dotsboxes" | "sprintduel" | "abilityduel";

/** One card on the hub: a skill or a game. */
export interface HubItem {
  href: string;
  title: string;
  tagline: string;
  accent: AccentId;
  /** Where its rating is kept (see `src/features/rating`). */
  ratingKey: string;
  /** Set for games, whose progress line comes from their own history. */
  gameId?: GameId;
  /** Set for skills, whose progress line and due reviews come from practice history. */
  skill?: (typeof SKILL_ORDER)[number];
  /** Announced but not built yet: shown as a card that says "Coming soon" and opens nothing. */
  comingSoon?: boolean;
}

export interface Category {
  id: CategoryId;
  label: string;
  /** The colour of the tab tile. */
  accent: AccentId;
  items: HubItem[];
}

const game = (gameId: GameId, href: string, title: string, tagline: string): HubItem => ({ href, title, tagline, accent: gameId, ratingKey: `game:${gameId}`, gameId });

/** Every skill and game, grouped under the four tabs of the home screen. */
export const CATEGORIES: Category[] = [
  {
    id: "math",
    label: "Math",
    accent: "addition",
    items: [
      ...SKILL_ORDER.map((id): HubItem => ({ href: skillHref(id), title: SKILL_META[id].title, tagline: SKILL_META[id].description, accent: id, ratingKey: `skill:${id}`, skill: id })),
      game("mindsprint", "/games/mindsprint", "MindSprint", "Add flashing numbers in your head."),
      game("sprintduel", "/games/sprint-duel", "Sprint Duel", "Mixed +, −, ×, ÷ against the clock."),
      game("abilityduel", "/games/ability-duel", "Ability Duel", "Race to GCD, LCM and factors."),
    ],
  },
  {
    id: "memory",
    label: "Memory",
    accent: "multiplication",
    items: [
      game("recall", "/games/recall", "Number Recall", "Memorise digits, type them back."),
      game("nback", "/games/n-back", "N-Back", "Match what came n steps back."),
      // Planned, not built: no page exists at their hrefs yet.
      { href: "/games/word-recall", title: "Word List Recall", tagline: "Remember a list of words, then recall them.", accent: "wordrecall", ratingKey: "game:wordrecall", comingSoon: true },
      { href: "/games/mental-rotation", title: "Mental Rotation", tagline: "Turn shapes in your head and match them.", accent: "mentalrotation", ratingKey: "game:mentalrotation", comingSoon: true },
    ],
  },
  {
    id: "puzzle",
    label: "Puzzle",
    accent: "division",
    items: [
      game("sudoku", "/games/sudoku", "Sudoku", "Fill 1 to 9, no repeats."),
      game("queens", "/games/queens", "Queens", "One queen per row, column, region."),
      game("zip", "/games/zip", "Zip", "One path through every number."),
      game("patches", "/games/patches", "Patches", "Split the grid to match the clues."),
    ],
  },
  {
    id: "strategy",
    label: "Strategy",
    accent: "exponents",
    items: [
      game("game2048", "/games/2048", "2048", "Merge tiles to reach 2048."),
      game("gomoku", "/games/gomoku", "Gomoku", "Get five in a row first."),
      game("minesweeper", "/games/minesweeper", "Minesweeper", "Clear the board, dodge the mines."),
      game("dotsboxes", "/games/dots-and-boxes", "Dots and Boxes", "Draw lines, claim the most boxes."),
    ],
  },
];
