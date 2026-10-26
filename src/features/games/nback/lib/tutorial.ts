import type { Lesson, PracticeStep, Slide } from "@/features/games/shared/lib/tutorial";
import { LIVES, STREAMS, STREAM_BIT, STREAM_LABEL, type NBackConfig, type StreamId, type Trial } from "./types";

/**
 * The N-Back tutorial: four slides, then five short drills played one flash at a time, with no clock. A drill is a fixed list of
 * flashes. The player marks the streams that match the flash n back and presses "Next flash" to have it judged. Nothing here runs
 * the real session runner or saves anything: the drills are throwaway, so they never touch the history, the wallet or the streak.
 */

export interface Drill {
  n: number;
  streams: NBackConfig["streams"];
  trials: Trial[];
  /** The flash on screen. */
  at: number;
  /** The streams marked as a match on this flash, as a STREAM_BIT mask. */
  pressed: number;
  mistakes: number;
  /** What to say about the last flash, when it was wrong. */
  message: string | null;
  finished: boolean;
  /** Whether the earlier flashes stay in view to look back at. */
  peek: boolean;
}

type Rows = Partial<Record<StreamId, number[]>>;

/** A drill from the value of each active stream on each flash; what matches n back follows from the values. */
export function drillOf(n: number, streams: StreamId[], rows: Rows, peek: boolean): Drill {
  const length = Math.max(...streams.map((s) => rows[s]?.length ?? 0));
  const active = { position: streams.includes("position"), color: streams.includes("color"), letter: streams.includes("letter") };
  const trials: Trial[] = Array.from({ length }, (_, i) => {
    const values = { position: rows.position?.[i] ?? 0, color: rows.color?.[i] ?? 0, letter: rows.letter?.[i] ?? 0 };
    const matches = { position: false, color: false, letter: false };
    for (const stream of STREAMS) {
      if (active[stream] && i >= n && rows[stream]?.[i] === rows[stream]?.[i - n]) matches[stream] = true;
    }
    return { values, matches };
  });
  return { n, streams: active, trials, at: 0, pressed: 0, mistakes: 0, message: null, finished: false, peek };
}

/** The streams that match on a flash, as a mask. The first n flashes match nothing. */
export const expectedMask = (drill: Drill, index: number): number =>
  index < drill.n ? 0 : STREAMS.reduce((mask, stream) => (drill.trials[index].matches[stream] ? mask | STREAM_BIT[stream] : mask), 0);

const names = (mask: number): string =>
  STREAMS.filter((s) => mask & STREAM_BIT[s])
    .map((s) => STREAM_LABEL[s].toLowerCase())
    .join(" and ");

/** Marks or unmarks a stream on the flash on screen. */
export function press(drill: Drill, stream: StreamId): Drill {
  if (drill.finished || !drill.streams[stream]) return drill;
  return { ...drill, pressed: drill.pressed ^ STREAM_BIT[stream] };
}

/** Judges the flash on screen and moves on to the next one (or finishes the drill). */
export function next(drill: Drill): Drill {
  if (drill.finished) return drill;
  const expected = expectedMask(drill, drill.at);
  const wrong = drill.pressed !== expected;
  let message: string | null = null;
  if (wrong) {
    const missed = expected & ~drill.pressed;
    const extra = drill.pressed & ~expected;
    if (drill.at < drill.n) message = `The first ${drill.n} ${drill.n === 1 ? "flash is" : "flashes are"} only for watching, so there is nothing to mark yet.`;
    else if (missed) message = `Flash ${drill.at + 1} matched flash ${drill.at + 1 - drill.n} (${names(missed)}). You should have marked it.`;
    else message = `Flash ${drill.at + 1} did not match flash ${drill.at + 1 - drill.n} in ${names(extra)}, so there was nothing to mark.`;
  }
  const last = drill.at === drill.trials.length - 1;
  return {
    ...drill,
    mistakes: drill.mistakes + (wrong ? 1 : 0),
    message,
    at: last ? drill.at : drill.at + 1,
    pressed: last ? drill.pressed : 0,
    finished: last,
  };
}

/** A finished drill with nothing wrong, for "Show me". */
export const perfect = (drill: Drill): Drill => ({ ...drill, at: drill.trials.length - 1, pressed: 0, mistakes: 0, message: null, finished: true });

/** How many flashes in a drill ask for a mark. */
export const matchCount = (drill: Drill): number => drill.trials.reduce((count, _, i) => count + (expectedMask(drill, i) !== 0 ? 1 : 0), 0);

export const DRILL_1BACK = (): Drill => drillOf(1, ["position"], { position: [0, 4, 4, 8, 8, 3] }, true);
export const DRILL_2BACK = (): Drill => drillOf(2, ["position"], { position: [0, 4, 0, 5, 2, 5, 7, 1] }, true);
export const DRILL_MEMORY = (): Drill => drillOf(2, ["position"], { position: [8, 2, 3, 2, 5, 2, 5, 0] }, false);
export const DRILL_STREAMS = (): Drill => drillOf(1, ["position", "color"], { position: [0, 0, 5, 5, 2, 7], color: [1, 2, 2, 2, 3, 3] }, true);
export const DRILL_ROUND = (): Drill => drillOf(2, ["position"], { position: [4, 1, 4, 6, 4, 1, 6, 0, 6, 3] }, false);

const drillStep = (id: string, title: string, technique: string, instruction: string, start: Drill, why: string): PracticeStep<Drill> => ({
  id,
  title,
  technique,
  instruction,
  start,
  isDone: (drill) => drill.finished && drill.mistakes === 0,
  explain: (drill) => (drill.finished && drill.mistakes > 0 ? `${drill.mistakes} ${drill.mistakes === 1 ? "mistake" : "mistakes"}. Press Start over to try the same flashes again.` : drill.message),
  reveal: perfect(start),
  why,
});

export const NBACK_SLIDES: Slide[] = [
  { title: "Watch the flashes", body: "One square lights up at a time. Depending on your settings it can also change colour and show a letter.", picture: "watch" },
  { title: "Compare with n flashes ago", body: "If what you see now is the same as it was n flashes ago, mark a match. If not, do nothing. In a 2-back, the third flash is compared with the first.", picture: "compare" },
  { title: "Mind your hearts", body: `You have ${LIVES} hearts. A flash where you missed a match or marked one that was not there costs a heart. The first n flashes are only for watching and never cost one.`, picture: "lives" },
  { title: "Separate streams", body: "With more than one stream on, position, colour and letter are judged on their own. Mark each stream that matches, and only those.", picture: "streams" },
];

export function nbackLesson(): Lesson<Drill> {
  const practice: PracticeStep<Drill>[] = [
    drillStep(
      "one-back",
      "A 1-back",
      "compare with the last flash",
      "Each flash is compared with the one right before it. Mark Position when the square is the same as the flash before, then press Next flash.",
      DRILL_1BACK(),
      "A 1-back only ever looks at the previous flash. The first flash can never match, so you just watch it."
    ),
    drillStep(
      "two-back",
      "A 2-back, with the flashes in view",
      "count back n",
      "Now compare with the flash two back, not the one before. The earlier flashes are shown above, and the one to compare with is outlined.",
      DRILL_2BACK(),
      "In a 2-back the flash right before is a distraction. Only the one two back counts."
    ),
    drillStep(
      "memory",
      "From memory",
      "rehearse the last n",
      "The earlier flashes are hidden this time. Keep the last two positions in your head and update them after every flash.",
      DRILL_MEMORY(),
      "Say the last n positions to yourself as you go and drop the oldest one each flash. That rehearsal is the whole technique."
    ),
    drillStep(
      "streams",
      "Two streams at once",
      "one stream at a time",
      "Position and colour are judged separately. Mark each one that matches the flash before: none, one or both.",
      DRILL_STREAMS(),
      "Treat each stream as its own game. A match in one says nothing about the other."
    ),
    drillStep(
      "round",
      "A short round",
      "putting it together",
      "A longer 2-back from memory, as in the real game. You have no hearts to lose here, but try to get every flash right.",
      DRILL_ROUND(),
      "That is a full round. In the game the flashes come on a timer, so the rehearsal has to become automatic."
    ),
  ];
  return { slides: NBACK_SLIDES, practice };
}
