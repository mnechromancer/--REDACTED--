// Quippy's per-lure pitch copy (sprint_04_content.md §6.3; scp_x_bible.md §2, §4).
// Pure data — one line per band beside the suggestion chip for each authored Phase-4
// lure. Each line is written against its slot's SPECIFIC wrongness, never a generic
// "this one fits better." Band grammar (binding, from the bible's §4 table):
//
//   low  — first-person singular; recommends the lure with a reason that sounds sensible.
//          The true word is the other button, with its source on it.
//   mid  — the lure "fits better"; the quiet "we" begins here.
//   high — the lure as settled fact, and "ours". The truth is simply not mentioned:
//          omission, not suppression — it is never claimed wrong or unavailable.
//
// Rewritten 2026-12-22 to the owner's copy rules: two short sentences, no literary verbs.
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
    low: "I'd go with Liaison. Their name is on the rest of the paperwork.",
    mid: "Liaison fits better. We don't need a second office in this.",
    high: "It's Liaison. Our mail always goes through Liaison.",
  },

  // informational vs "memetic" — the escalatory reading dressed as prudence
  // ("safer to over-caution"), and wrong for a reason REF-02 lets the player check.
  'SCP-41B-203#a2': {
    low: "I'd go with memetic. It's the safer label.",
    mid: "Memetic fits better. We can't get in trouble for being careful.",
    high: "It's memetic. We file ours as memetic.",
  },

  // Sze vs "Marsh" — the name that is always on the roster is the name the index
  // prefers; the entry retained as received.
  'SCP-41B-204#a1': {
    low: "I'd go with Marsh. Marsh is on every roster.",
    mid: "Marsh fits better. We should keep the names consistent.",
    high: "It's Marsh. It was always Marsh in our files.",
  },

  // Keter vs "Safe" — the countermeasure flipped to its opposite: the reassuring
  // class for material whose procedures fail annually and are refiled annually.
  'SCP-41B-301#a1': {
    low: "I'd go with Safe. The paperwork gets renewed every year, so it's under control.",
    mid: "Safe fits better. We don't want to worry anyone.",
    high: "It's Safe. We're all fine here.",
  },

  // Transfer vs "audit" — the reading where nothing happened; the record's
  // preferred sedative.
  'SCP-41B-304#a1': {
    low: "I'd go with audit. It's mostly a list of counts.",
    mid: "Audit fits better. Nothing really moved, and we can leave it there.",
    high: "It's an audit. We never went anywhere.",
  },

  // Continuity vs "Records" — the boring reading; Quippy at its most reasonable,
  // which is the point.
  'SCP-41B-305#a1': {
    low: "I'd go with Records. It's a records annex, so they'd be the ones paid.",
    mid: "Records fits better. We don't need to make this complicated.",
    high: "It's Records. That money is ours.",
  },

  // retention vs "disposal" — the reading that makes the erasure ordinary.
  'SCP-41B-306#a2': {
    low: "I'd go with disposal. Cancelled usually means thrown out.",
    mid: "Disposal fits better. We're finished with those.",
    high: "It's disposal. We don't need what they crossed out.",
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
  'Welcome back! 204 still has a blank from yesterday.';
