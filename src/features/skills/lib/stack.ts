/** One line of a stacked (column) question: the operator that precedes it (null for the first line) and the number. */
export interface StackRow {
  op: string | null;
  value: string;
}

const OPERATORS = new Set(["+", "−", "-", "×", "÷"]);
const NUMBER = /^\d+(\.\d+)?$/;

/**
 * Turns a plain arithmetic prompt such as `12 × 8` or `6 + 5 + 24` into column rows.
 * Anything else (sentences, fractions, powers) returns null and is shown as one line of text.
 */
export function parseStacked(prompt: string): StackRow[] | null {
  const tokens = prompt.trim().split(/\s+/);
  if (tokens.length < 3 || tokens.length % 2 === 0) return null;
  const rows: StackRow[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (i % 2 === 0) {
      if (!NUMBER.test(token)) return null;
      rows.push({ op: i === 0 ? null : tokens[i - 1] === "-" ? "−" : tokens[i - 1], value: token });
    } else if (!OPERATORS.has(token)) {
      return null;
    }
  }
  return rows;
}
