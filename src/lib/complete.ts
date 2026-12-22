// Tab completion for the command line (sprint A). A PURE function over the typed
// line and the holdings the operator can already list.
//
// The honesty contract (invariant 3 — AMBER never volunteers): completion covers
// exactly two vocabularies, both of which AMBER prints on request anyway —
//   1. command names (what `help` and `man` list), and
//   2. designations of records that are mounted or on the shelf (what `ls` lists).
// It never completes a WORD: not an `xref` operand, not a note, not a field's value.
// A record no consignment has delivered does not complete (its existence is not
// AMBER's to confirm), and the one name AMBER holds no page for is not a candidate.

/** Canonical command names, as `help` prints them. */
export const COMMANDS = [
  'open', 'next', 'prepare', 'cite', 'xref', 'diff', 'ls', 'docket', 'clock', 'status', 'log', 'verify',
  'mail', 'note', 'notes', 'end', 'prov', 'man', 'help',
] as const;

export interface Completion {
  /** the line after completion (unchanged when nothing completes) */
  line: string;
  /** every candidate, when the typed prefix is ambiguous (printed for the operator) */
  options: string[];
}

function commonPrefix(xs: string[]): string {
  if (xs.length === 0) return '';
  let p = xs[0];
  for (const x of xs) while (!x.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1);
  return p;
}

/** Which vocabulary completes argument `n` (0-based) of `cmd`; null = none. */
function argVocabulary(
  cmd: string,
  n: number,
  holdings: readonly string[],
  consignment: readonly string[],
  manPages: readonly string[],
): readonly string[] | null {
  switch (cmd) {
    case 'open':
    case 'o':
      return n === 0 ? holdings : null;
    case 'diff':
      return n < 2 ? holdings : null;
    case 'docket':
    case 'log':
      return n === 0 ? consignment : null;
    case 'man':
      return n === 0 ? manPages : null;
    case 'ls':
      return n === 0 ? ['batch', 'shelf'] : null;
    case 'next':
    case 'n':
      return n === 0 ? ['doc'] : null;
    default:
      return null; // xref, note, mail, … take the operator's own words
  }
}

/**
 * Complete the last token of `line`. `holdings` = every reachable designation
 * (shelf + mounted); `consignment` = the mounted inbound ones; `manPages` = the
 * pages on file.
 */
export function complete(
  line: string,
  holdings: readonly string[],
  consignment: readonly string[],
  manPages: readonly string[],
): Completion {
  const lead = line.replace(/^\s+/, '');
  const tokens = lead.split(/\s+/);
  const last = tokens[tokens.length - 1] ?? '';
  const head = tokens.slice(0, -1);
  const vocab =
    head.length === 0 ? COMMANDS : argVocabulary(head[0].toLowerCase(), head.length - 1, holdings, consignment, manPages);
  if (!vocab || !last) return { line, options: [] };
  const matches = vocab.filter((v) => v.toLowerCase().startsWith(last.toLowerCase()));
  if (matches.length === 0) return { line, options: [] };
  const rebuilt = (tok: string, done: boolean) => [...head, tok].join(' ') + (done ? ' ' : '');
  if (matches.length === 1) return { line: rebuilt(matches[0], true), options: [] };
  const prefix = commonPrefix(matches);
  return { line: rebuilt(prefix.length > last.length ? prefix : last, false), options: matches };
}
