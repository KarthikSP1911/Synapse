/**
 * The shape of a game tutorial: a few illustrated slides, then practice steps on a small fixed board. Everything here is plain
 * data and pure functions, so a lesson can be checked in tests without a browser. Nothing in a tutorial is saved, scored or paid:
 * it runs on throwaway state and never touches the history, the wallet or the streak.
 */

export interface Slide {
  title: string;
  /** One or two short sentences. */
  body: string;
  /** Which picture the game's tutorial draws for this slide (the game decides what the id means). */
  picture: string;
}

/** One thing to do on the practice board. `S` is the game's own state. */
export interface PracticeStep<S> {
  id: string;
  title: string;
  /** What to do, in one or two sentences. */
  instruction: string;
  /** The solving technique this step teaches, by name; shown as a small label. */
  technique?: string;
  /** What to point at on the board while the step is not done: rows/columns/regions by the game's own unit ids, and cell indexes. */
  highlight?: { units: string[]; cells: number[] };
  /** The board as the step starts. It must not already be done. */
  start: S;
  /** Whether the player has done what the step asks. */
  isDone: (state: S) => boolean;
  /** Live feedback while the step is not done (for example a broken rule); null when there is nothing to say. */
  explain: (state: S) => string | null;
  /** The board with the step done; "Show me" moves to it. */
  reveal: S;
  /** The reason it works, shown once the step is done. */
  why: string;
}

export interface Lesson<S> {
  slides: Slide[];
  practice: PracticeStep<S>[];
}

/** Total pages: the slides, then the practice steps. */
export const pageCount = <S>(lesson: Lesson<S>): number => lesson.slides.length + lesson.practice.length;

export type Page<S> = { kind: "slide"; slide: Slide; index: number } | { kind: "practice"; step: PracticeStep<S>; index: number };

export function pageAt<S>(lesson: Lesson<S>, index: number): Page<S> | null {
  if (!Number.isInteger(index) || index < 0 || index >= pageCount(lesson)) return null;
  return index < lesson.slides.length
    ? { kind: "slide", slide: lesson.slides[index], index }
    : { kind: "practice", step: lesson.practice[index - lesson.slides.length], index };
}

/** Whether "Next" is allowed on a page: always on a slide, and on a practice step only once it is done. */
export const canAdvance = <S>(page: Page<S>, state: S): boolean => page.kind === "slide" || page.step.isDone(state);

/**
 * Problems with a lesson, or an empty list when it is sound: every step starts undone, can be completed by "Show me", has a
 * unique id and has text to show. Game tests call this for each of their lessons.
 */
export function lessonProblems<S>(lesson: Lesson<S>): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  if (lesson.slides.length === 0) problems.push("no slides");
  if (lesson.practice.length === 0) problems.push("no practice steps");
  for (const step of lesson.practice) {
    if (seen.has(step.id)) problems.push(`duplicate step id ${step.id}`);
    seen.add(step.id);
    if (step.isDone(step.start)) problems.push(`${step.id}: already done when it starts`);
    if (!step.isDone(step.reveal)) problems.push(`${step.id}: "Show me" does not finish the step`);
    if (!step.title || !step.instruction || !step.why) problems.push(`${step.id}: missing text`);
  }
  return problems;
}
