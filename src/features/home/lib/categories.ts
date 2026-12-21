import { SKILL_META, SKILL_ORDER } from "@/features/skills/lib/meta";
import { skillHref } from "@/features/skills/lib/routes";
import type { AccentId } from "@/lib/accent";

export const CATEGORY_IDS = ["math", "memory", "puzzle", "strategy"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];
export const isCategoryId = (value: unknown): value is CategoryId => CATEGORY_IDS.includes(value as CategoryId);

export type GameId = "mindsprint" | "recall" | "sudoku" | "game2048" | "queens" | "zip" | "patches" | "nback" | "minesweeper" | "gomoku" | "dotsboxes" | "abilityduel";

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
      game("mindsprint", "/games/mindsprint", "MindSprint", "Numbers flash by. Add them up in your head."),
      game("abilityduel", "/games/ability-duel", "Ability Duel", "Race an opponent: GCD, LCM and prime factors."),
    ],
  },
  {
    id: "memory",
    label: "Memory",
    accent: "multiplication",
    items: [
      game("recall", "/games/recall", "Number Recall", "Memorise digits, then type them back in order."),
      game("nback", "/games/n-back", "N-Back", "Does it match the one from n steps back?"),
    ],
  },
  {
    id: "puzzle",
    label: "Puzzle",
    accent: "division",
    items: [
      game("sudoku", "/games/sudoku", "Sudoku", "Fill the grid with 1 to 9, no repeats."),
      game("queens", "/games/queens", "Queens", "One queen in every row, column and region."),
      game("zip", "/games/zip", "Zip", "Join the numbers with one path that fills the grid."),
      game("patches", "/games/patches", "Patches", "Split the grid into patches that match each clue."),
    ],
  },
  {
    id: "strategy",
    label: "Strategy",
    accent: "exponents",
    items: [
      game("game2048", "/games/2048", "2048", "Slide and merge matching tiles to reach 2048."),
      game("gomoku", "/games/gomoku", "Gomoku", "Get five stones in a row before the computer does."),
      game("minesweeper", "/games/minesweeper", "Minesweeper", "Open every safe square. Numbers count nearby mines."),
      game("dotsboxes", "/games/dots-and-boxes", "Dots and Boxes", "Close boxes by drawing lines. Most boxes wins."),
    ],
  },
];
