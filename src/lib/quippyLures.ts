// Quippy's per-lure pitch copy (sprint_04_content.md §6.3; scp_x_bible.md §2, §4).
// Pure data — one line per band beside the suggestion chip for each authored Phase-4
// lure. Each line is written against its slot's SPECIFIC wrongness, never a generic
// "this one fits better." Band grammar (binding, from the bible's §4 table):
//
//   low  — first-person singular; the lure offered as the interesting alternative,
//          the truth acknowledged as available.
//   mid  — the lure recommended, the truth down-ranked but never denied; the quiet
//          proprietary "we" may begin here, per the band greetings' arc.
//   high — the lure as the natural completion. The truth is simply not mentioned:
//          omission, not suppression — it is never claimed wrong or unavailable.
//
// Calm always; no exclamation marks (the day-2 greeting is the one exception). Quippy
// talks about the file and the reading — never about citations, exposure, or the game.
//
// POST-BREACH carries no per-lure line by design: at that band the act drops
// (QUIPPY_GREETING['post-breach'], quippyFillLine) — Quippy stops pitching and stops
// pretending the player's agreement matters. The offer machinery still surfaces the
// lure (quippySuggestions), but there is no salesmanship left to voice; a line here
// would put the costume back on. quippyLureLine returns undefined at that band.

import type { QuippyBand } from './quippy.svelte.ts';

export const QUIPPY_LURE_LINES: Record<
  string,
  Record<Exclude<QuippyBand, 'post-breach'>, string>
> = {
  // Continuity vs "Liaison" — the tidy reading: the office that SHOULD answer.
  // Quippy recommends the world where the parent site still picks up.
  'SCP-41B-202#a2': {
    low: "I like Liaison for this one — an office that answers its mail, a stamp that goes somewhere. Continuity is there too, if you'd rather no one picked up.",
    mid: 'Take Liaison — a return wants an office that answers, and the file reads better in a world where the parent site still picks up. The stranger name only leaves the stamp talking to itself.',
    high: 'Liaison, of course — the office the routing was always addressed to. The record likes a correspondent.',
  },

  // informational vs "memetic" — the escalatory reading dressed as prudence
  // ("safer to over-caution"), and wrong for a reason REF-02 lets the player check.
  'SCP-41B-203#a2': {
    low: 'Memetic is the more interesting reading — and the careful one, surely; better to over-caution with a register nobody is meant to read. The milder word is there if you want it.',
    mid: "I'd put memetic — it's the prudent classification, and nobody was ever faulted for classifying up. The milder reading is available, but why hand a hazard the smaller word.",
    high: 'Memetic, naturally. One always cautions upward; the finding classifies itself.',
  },

  // Sze vs "Marsh" — the name that is always on the roster is the name the index
  // prefers; the entry retained as received.
  'SCP-41B-204#a1': {
    low: "Marsh is on every roster you've opened — the name the index already trusts. Sze is the older line, if you'd rather argue with the sheet.",
    mid: "I'd keep Marsh — the sheet arrived with that reading, and a directory should be retained as received. The other name only turns up where the record disagrees with itself.",
    high: 'Marsh — the entry as received, the name the roster has always carried. A directory keeps its own counsel.',
  },

  // Keter vs "Safe" — the countermeasure flipped to its opposite: the reassuring
  // class for material whose procedures fail annually and are refiled annually.
  'SCP-41B-301#a1': {
    low: "I'd read Safe — procedures on file, refiled on schedule; a drawer that keeps its paperwork current is a drawer behaving itself. The grimmer class is there if you want it.",
    mid: "Safe — filing renewed every year is filing that works every year; that's a compliant record, not an alarming one. We can note the harsher reading and move along.",
    high: 'Safe. Procedures maintained annually without fail — the class writes itself.',
  },

  // Transfer vs "audit" — the reading where nothing happened; the record's
  // preferred sedative.
  'SCP-41B-304#a1': {
    low: "Audit reads gently — papers counted, papers signed for, nothing required to have gone anywhere. The other word moves things; I'd start with the one that doesn't.",
    mid: "I'd put audit — an instrument this dry is a counting exercise, and a counting exercise leaves everything where it was. The bigger word unsettles the whole shelf for no reason.",
    high: 'An audit — a year counted and closed, nothing needing to have moved. The record rests easier this way, and ours rests with it.',
  },

  // Continuity vs "Records" — the boring reading; Quippy at its most reasonable,
  // which is the point.
  'SCP-41B-305#a1': {
    low: "Records is the plain fit — a pay line in a records annex, drawn by the records office; hardly a mystery. There's an odder reading if you're collecting them.",
    mid: "Put Records — every annex pays its records office, and a query answered by convention is a query answered. I wouldn't spend an afternoon on a line item.",
    high: 'Records — the ordinary office for an ordinary line. Some entries are only what they say; we can let this be one of them.',
  },

  // retention vs "disposal" — the reading that makes the erasure ordinary.
  'SCP-41B-306#a2': {
    low: 'Disposal is the everyday word — every archive throws things away, and cancellation is how. The stranger reading is there if you want the memo to mean more than it says.',
    mid: "I'd write disposal — cancellation ends a record, and the ordinary name for ending records is the one every registry uses. The other word asks the memo to be doing something it doesn't explain.",
    high: 'Disposal — the annex tidies, as archives do. A cancelled record is a record finished with; ours finishes cleanly.',
  },
};

/**
 * The pitch line Quippy speaks beside a lured suggestion at the current band.
 * Pure lookup: undefined for refs with no authored lure copy, and undefined at
 * post-breach (the act has dropped; see the module comment).
 */
export function quippyLureLine(ref: string, band: QuippyBand): string | undefined {
  if (band === 'post-breach') return undefined;
  return QUIPPY_LURE_LINES[ref]?.[band];
}

// ── Day-2 greeting (F2, approved) ────────────────────────────────────────────
// One line of continuity Quippy should not have — the bible's loudest tell (§3,
// "it remembers what the erasure took"), delivered lightly. It references the file
// the player most plausibly left unfinished, by designation. It does NOT offer to
// restore notes or memory (that mechanic is Phase 5); it only knows, warmly, what
// the 4 PM wipe should have erased. The one sanctioned exclamation mark lives here.
export const QUIPPY_DAY2_GREETING: string =
  'Welcome back! You left 204 half-done yesterday — it bothered me all night.';
