import { APP_ACTIVITY, isPlay, type ActivityId } from "./activities";
import { recordKey, type TimeRecord } from "./types";
import { HOUR_MS, localHourStart } from "./zone";

/**
 * Turns what happens on the page (it is shown or hidden, the player touches it, a game starts, pauses or ends) into
 * active time per session and clock hour. Pure: the caller passes the time of every event, so it is tested without
 * timers or a DOM.
 *
 * What counts:
 *  - nothing while the page is hidden;
 *  - a running game or drill counts for that game. A paused one counts as the rest of the app;
 *  - self-paced screens (puzzles, menus) stop counting `IDLE_MS` after the last input;
 *  - clocked screens (a flash sequence, a timed round) run without input, but stop after `CLOCKED_IDLE_MS` without
 *    any, so a game left open on a table does not count for hours;
 *  - exactly one activity counts at a time, so the app total is never inflated.
 */

/** Self-paced screens count this long after the last input (thinking time), then stop. */
export const IDLE_MS = 60_000;
/** Clocked screens run without input, up to this long. */
export const CLOCKED_IDLE_MS = 5 * 60_000;
/** Play with gaps shorter than this is one continuous stretch, for break reminders; a longer gap is a break. */
export const BREAK_GAP_MS = 5 * 60_000;
/** Time in the rest of the app after a gap this long starts a new session. */
const APP_SESSION_GAP_MS = 5 * 60_000;

export interface PlayOptions {
  /** Runs on its own clock (flashes, a timed round), so it counts without input. */
  clocked?: boolean;
  paused?: boolean;
}

export interface PlayHandle {
  update(options: PlayOptions, now: number): void;
  release(now: number): void;
}

interface Foreground {
  token: number;
  activity: ActivityId;
  clocked: boolean;
  paused: boolean;
}

interface Session {
  clientId: string;
  activity: ActivityId;
  startedAt: number;
  /** The last counted instant. */
  lastAt: number;
}

export interface TrackerOptions {
  timeZone: string;
  newId: () => string;
  /** The break-reminder interval, or null when reminders are off. Read when a game ends. */
  breakAfterMs?: () => number | null;
  /** Called when a game or drill ends after at least the interval of continuous play. */
  onBreakDue?: (playedMs: number) => void;
}

export class ScreenTimeTracker {
  private visible = false;
  private lastInput = 0;
  private lastTick: number;
  private foregrounds: Foreground[] = [];
  private nextToken = 1;
  /** Session per foreground token (games) or 0 (the rest of the app). */
  private sessions = new Map<number, Session>();
  private records = new Map<string, TimeRecord>();
  private dirty = new Set<string>();
  private streakMs = 0;
  private lastPlayAt = -Infinity;

  constructor(
    private readonly options: TrackerOptions,
    now: number
  ) {
    this.lastTick = now;
    this.lastInput = now;
  }

  /** Counts everything up to `now`. Call before reading records; every other method does it first. */
  advance(now: number): void {
    const from = this.lastTick;
    if (now <= from) return;
    this.lastTick = now;
    if (!this.visible) return;

    const fg = this.foregrounds[this.foregrounds.length - 1];
    const running = fg && !fg.paused ? fg : null;
    const activity = running ? running.activity : APP_ACTIVITY;
    const clocked = running?.clocked ?? false;
    const end = Math.min(now, this.lastInput + (clocked ? CLOCKED_IDLE_MS : IDLE_MS));
    if (end <= from) return;

    const session = this.sessionFor(running?.token ?? 0, activity, from);
    this.count(session, from, end);
    if (isPlay(activity)) {
      if (from - this.lastPlayAt > BREAK_GAP_MS) this.streakMs = 0;
      this.streakMs += end - from;
      this.lastPlayAt = end;
    }
  }

  setVisible(visible: boolean, now: number): void {
    this.advance(now);
    if (visible && !this.visible) this.lastInput = now;
    this.visible = visible;
  }

  input(now: number): void {
    this.advance(now);
    this.lastInput = now;
  }

  /** A game or drill is being played from `now` until the handle is released. */
  play(activity: ActivityId, options: PlayOptions, now: number): PlayHandle {
    this.advance(now);
    const fg: Foreground = { token: this.nextToken++, activity, clocked: !!options.clocked, paused: !!options.paused };
    this.foregrounds.push(fg);
    this.lastInput = now;
    let released = false;
    return {
      update: (next, at) => {
        if (released) return;
        this.advance(at);
        // Pausing or resuming is something the player just did.
        if (fg.paused !== !!next.paused) this.lastInput = at;
        fg.clocked = !!next.clocked;
        fg.paused = !!next.paused;
      },
      release: (at) => {
        if (released) return;
        released = true;
        this.advance(at);
        this.foregrounds = this.foregrounds.filter((f) => f !== fg);
        this.sessions.delete(fg.token);
        this.lastInput = Math.max(this.lastInput, at);
        this.checkBreak(at);
      },
    };
  }

  /** The records changed since the last call. They keep growing while their session runs: save the largest copy. */
  drain(now: number): TimeRecord[] {
    this.advance(now);
    const out = [...this.dirty].map((key) => ({ ...this.records.get(key)! }));
    this.dirty.clear();
    // Hours that are over and saved are no longer needed here.
    const current = localHourStart(now, this.options.timeZone);
    for (const [key, record] of this.records) if (record.hourStart < current - HOUR_MS) this.records.delete(key);
    return out;
  }

  /** Continuous play so far (for tests and the reminder). */
  get playStreakMs(): number {
    return this.streakMs;
  }

  private checkBreak(now: number): void {
    const interval = this.options.breakAfterMs?.() ?? null;
    if (interval === null || this.foregrounds.some((f) => isPlay(f.activity))) return;
    if (now - this.lastPlayAt > BREAK_GAP_MS) this.streakMs = 0;
    if (this.streakMs >= interval) {
      const played = this.streakMs;
      // The next reminder comes after another full interval.
      this.streakMs = 0;
      this.options.onBreakDue?.(played);
    }
  }

  private sessionFor(token: number, activity: ActivityId, from: number): Session {
    let session = this.sessions.get(token);
    if (session && token === 0 && from - session.lastAt > APP_SESSION_GAP_MS) session = undefined;
    if (!session) {
      session = { clientId: this.options.newId(), activity, startedAt: from, lastAt: from };
      this.sessions.set(token, session);
    }
    return session;
  }

  /** Adds [from, end) to the session, split at local hour boundaries. */
  private count(session: Session, from: number, end: number): void {
    let at = from;
    while (at < end) {
      const hourStart = localHourStart(at, this.options.timeZone);
      const stop = Math.min(end, hourStart + HOUR_MS);
      const key = recordKey({ clientId: session.clientId, hourStart });
      let record = this.records.get(key);
      if (!record) {
        record = { clientId: session.clientId, activity: session.activity, hourStart, activeMs: 0, startedAt: session.startedAt, endedAt: at };
        this.records.set(key, record);
      }
      record.activeMs = Math.min(HOUR_MS, record.activeMs + (stop - at));
      record.endedAt = stop;
      this.dirty.add(key);
      at = stop;
    }
    session.lastAt = end;
  }
}
