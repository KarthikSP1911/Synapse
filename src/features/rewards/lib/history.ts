import type { LedgerEntry } from "./types";

/**
 * The wallet history as people read it: one row per practice session or game, not one per correct answer or round.
 * A session's earnings share its `ref` (the session's id), so they are clubbed into one row that stands where the
 * session's latest coins landed, with that moment's balance. Everything else (purchases, hints, refunds, shields) stays
 * a row of its own.
 */

export interface HistoryRow {
  /** Stable React key. */
  id: string;
  /** The entries in this row, oldest first; one for an ungrouped entry. */
  entries: LedgerEntry[];
  /** The newest entry: its time, type and balance stand for the row. */
  latest: LedgerEntry;
  amount: number;
  title: string;
  /** "6 correct rounds + session bonus"; null for a single entry. */
  detail: string | null;
  pending: boolean;
}

const isBonus = (e: LedgerEntry) => e.key.endsWith(":bonus");

/** "MindSprint round 3" -> "MindSprint"; "Correct answer" (practice) -> "Practice". */
function sessionName(entries: readonly LedgerEntry[]): string {
  const first = entries[0];
  if (first.key.startsWith("practice:")) return "Practice";
  const round = entries.find((e) => !isBonus(e));
  if (round) return round.reason.replace(/\s+round\s+\d+$/i, "");
  return first.reason.replace(/\s+session completed$/i, "");
}

function describe(entries: readonly LedgerEntry[]): { title: string; detail: string } {
  const name = sessionName(entries);
  const practice = entries[0].key.startsWith("practice:");
  const items = entries.filter((e) => !isBonus(e)).length;
  const bonus = entries.some(isBonus);
  const noun = practice ? (items === 1 ? "correct answer" : "correct answers") : items === 1 ? "correct round" : "correct rounds";
  const parts = [items > 0 ? `${items} ${noun}` : null, bonus ? "session bonus" : null].filter(Boolean);
  return { title: `${name} session`, detail: parts.join(" + ") };
}

/** Groups a history given newest first; the result is newest first too. */
export function groupHistory(newestFirst: readonly LedgerEntry[]): HistoryRow[] {
  const groups = new Map<string, LedgerEntry[]>();
  const order: (string | LedgerEntry)[] = [];
  for (const entry of newestFirst) {
    if (entry.type !== "earning" || !entry.ref) {
      order.push(entry);
      continue;
    }
    const key = `earning:${entry.ref}`;
    const group = groups.get(key);
    if (group) group.push(entry);
    else {
      groups.set(key, [entry]);
      order.push(key);
    }
  }
  return order.map((item): HistoryRow => {
    if (typeof item !== "string") return { id: item.id, entries: [item], latest: item, amount: item.amount, title: item.reason, detail: null, pending: !!item.pending };
    const entries = [...groups.get(item)!].reverse();
    const latest = entries[entries.length - 1];
    const amount = entries.reduce((s, e) => s + e.amount, 0);
    if (entries.length === 1) return { id: latest.id, entries, latest, amount, title: latest.reason, detail: null, pending: !!latest.pending };
    const { title, detail } = describe(entries);
    return { id: item, entries, latest, amount, title, detail, pending: entries.some((e) => e.pending) };
  });
}
