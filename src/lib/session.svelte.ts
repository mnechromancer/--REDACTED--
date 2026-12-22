// Session state — the boot flag, Quippy's first-contact latch, and (Phase 1, v3)
// the DAY CYCLE: the receiving site's 4 AM → 4 PM window and the doomed scratchpad.
//
// The transmittal model (decision v3-A, amber_build_decisions.md §"v3"): what the
// 4 PM erasure takes is the player's WORK-PRODUCT — `notes` here, the forged-citation
// buffers and terminal log in ui.svelte.ts. What persists is run state: the overlay
// (cited commits are "transmitted"; even Quippy's fills survive — a tell), exposure,
// breaches, and the permanent quippyTouched taint. Nothing in this module touches
// truth/overlay; it is the clock and the notepad.
//
// (History: the v2 scripted-onboarding module this replaced is described in
// archive/handoff_reset_build.md §5. `booting`/`quippyMet` are its survivors.)

/**
 * `booting` — true until the player leaves the bootup screen and is handed the
 * terminal.
 * `quippyMet` — false until Quippy's uninvited first contact fires. v3 trigger
 * (decision v3-C): the player's FIRST successful forged-and-committed citation —
 * Quippy watches honest work before it interrupts. Latched per run.
 * `quippyMetDay` — the day first contact fired (null until it has). Run state,
 * like `quippyMet`: the wipe never touches it, which is the point — Quippy's
 * cross-wipe continuity greeting (Phase 4, fork F2) only makes sense when the
 * acquaintance predates today's erasure.
 * `day` — the current day, 1-based. Inbound files with `day <= session.day` are
 * mounted (reachable); the rest have not arrived yet. Tests may set 0 ("before the
 * first batch") to make every inbound file unreachable.
 * `notes` — the in-fiction scratchpad (`note` command). Exists to be erased at
 * 4 PM: advanceDay() destroys it, and that loss is the theme taught mechanically.
 */
export const session = $state<{
  booting: boolean;
  quippyMet: boolean;
  quippyMetDay: number | null;
  day: number;
  /** Station minutes worked since 0400 (clock.ts), and the records read this shift. Both start over each day. */
  minutes: number;
  read: string[];
  notes: string[];
  /**
   * The record each note was written on (parallel to `notes`; null = written with
   * no record open). Makes the scratchpad visible where it was made — a margin
   * mark on that record — so its loss at 16:00 is seen, not inferred. Same doomed
   * store, same wipe: this is an index over `notes`, not a second channel.
   */
  noteAt: (string | null)[];
  /**
   * What Quippy kept (sprint B). At 16:00 the station destroys the scratchpad; the
   * thing riding the batch does not. Yesterday's notes sit here, out of AMBER's
   * sight, until the player misses them — then it offers them back (ui.notesWanted).
   * Run state, like its acquaintance: the wipe is exactly what does not reach it.
   * This IS the forbidden persistence channel of invariant 7, held by the one
   * character allowed to offer it, and taking it is a touch (game.offBoardTouch).
   * Only the last shift's notes are kept; a shift with none leaves nothing to offer.
   */
  kept: { day: number; notes: string[]; noteAt: (string | null)[] } | null;
  /** The day Quippy last made the notes offer (once a day), or 0. */
  keptOfferedDay: number;
  /**
   * The run read back at the ending (sprint B): refusals per field, and how often
   * Quippy was sent away with nothing taken. Run state; no screen shows it mid-run.
   */
  tally: { refused: Record<string, number>; sentAway: number; firstSentAwayDay: number | null; touchesSeen: number };
  /**
   * True once a COMPLETE, untainted consignment has gone out at 16:00 — the run is
   * over and the true ending shows. The last commit no longer ends the game on the
   * spot (playtest 2026-12: the ending cut in mid-shift, on a keystroke); the
   * player closes the shift themselves, the way every other day closes.
   */
  transmitted: boolean;
}>({
  booting: true,
  quippyMet: false,
  quippyMetDay: null,
  day: 1,
  minutes: 0,
  read: [],
  notes: [],
  noteAt: [],
  kept: null,
  keptOfferedDay: 0,
  tally: { refused: {}, sentAway: 0, firstSentAwayDay: null, touchesSeen: 0 },
  transmitted: false,
});

/** Leave the bootup screen and hand over the terminal. */
export function beginSession(): void {
  session.booting = false;
}

/** Append a line to the doomed scratchpad. */
export function addNote(text: string, item: string | null = null): void {
  const t = text.trim();
  if (!t) return;
  session.notes.push(t);
  session.noteAt.push(item);
}

/** The notes written on `item`, in the order they were made. */
export function notesOn(item: string): string[] {
  return session.notes.filter((_, i) => session.noteAt[i] === item);
}

/**
 * The 4 PM → 4 AM turnover, engine half: destroy the notes, advance the day.
 * The presentation half (ui.endShift) also wipes the citation buffers, the live
 * selection, and the terminal log, then announces the new consignment and mail.
 * Deliberately NOT wiped: overlay, exposure, breaches, quippyTouched, quippyMet —
 * run state survives the erasure (Phase-1 decision: breaches recompute from
 * exposure, which persists, so "the wipe clears breach effects" would be a lie;
 * the erasure takes work-product, not consequences).
 */
export function advanceDay(): void {
  session.kept = session.notes.length
    ? { day: session.day, notes: [...session.notes], noteAt: [...session.noteAt] }
    : null;
  session.notes = [];
  session.noteAt = [];
  session.day += 1;
  session.minutes = 0;
  session.read = [];
}

/** Reset for a fresh run (called from App beside loadCorpus). */
export function resetSession(): void {
  session.booting = true;
  session.quippyMet = false;
  session.quippyMetDay = null;
  session.day = 1;
  session.minutes = 0;
  session.read = [];
  session.notes = [];
  session.noteAt = [];
  session.kept = null;
  session.keptOfferedDay = 0;
  session.tally = { refused: {}, sentAway: 0, firstSentAwayDay: null, touchesSeen: 0 };
  session.transmitted = false;
}
