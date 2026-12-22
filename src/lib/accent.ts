import type { Skill } from "@/features/skills/lib/types";

/** Games and skills each own one accent colour. No React here, so server and client share it. */
export type AccentId = Skill | "mindsprint" | "recall" | "sudoku" | "game2048" | "queens" | "zip" | "patches" | "nback" | "minesweeper" | "gomoku" | "dotsboxes" | "sprintduel" | "abilityduel" | "wordrecall" | "mentalrotation";

/** The one place accent colours are defined. Tiles, outlines and selected labels all read from this. */
export const ACCENT: Record<AccentId, string> = {
  multiplication: "#50A8F5",
  addition: "#FFD60A",
  subtraction: "#FF5C67",
  division: "#19C982",
  percentage: "#A855F7",
  fraction: "#06B6D4",
  square: "#F97316",
  exponents: "#EC4899",
  mindsprint: "#F59E0B",
  recall: "#818CF8",
  sudoku: "#2DD4BF",
  game2048: "#FB923C",
  queens: "#A78BFA",
  zip: "#60A5FA",
  patches: "#A3E635",
  nback: "#F0ABFC",
  minesweeper: "#F43F5E",
  gomoku: "#FBBF24",
  dotsboxes: "#38BDF8",
  sprintduel: "#4ADE80",
  abilityduel: "#E879F9",
  wordrecall: "#6EE7B7",
  mentalrotation: "#FCA5A5",
};
