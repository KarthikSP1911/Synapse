/** How a finished game went, which decides the result screen's headline and its colour. `done` is a solo game with no winner. */
export type ResultOutcome = "won" | "lost" | "draw" | "done";

const HEADLINE: Record<ResultOutcome, string> = { won: "You won", lost: "You lost", draw: "Draw", done: "Finished" };

/** The headline of the result screen: the game's own wording when it has one, else the plain outcome. */
export function resultHeadline(outcome: ResultOutcome, title?: string): string {
  return title && title.trim() !== "" ? title : HEADLINE[outcome];
}

/** Won, lost or drawn, from the player's and the opponent's final scores. */
export function outcomeFromScores(you: number, them: number): "won" | "lost" | "draw" {
  return you > them ? "won" : you < them ? "lost" : "draw";
}

/** Which side of a two-sided score gets the outcome colour: the player's when they won, the opponent's when they lost. */
export function highlightedSide(outcome: ResultOutcome): 0 | 1 | null {
  return outcome === "won" ? 0 : outcome === "lost" ? 1 : null;
}
