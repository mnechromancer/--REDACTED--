// The shift clock (sprint C, owner's card 2026-12-21: "Add a shift clock"). A shift runs
// 0400 to 1600, and AMBER work takes station time: reading a record, searching, a refused
// commit. At 1600 AMBER takes no more work and the operator closes the shift. What was not
// finished carries over (every mounted record stays mounted), so running out is never a
// failure, only another day. Quippy takes no time and still answers after 1600: that is
// its offer, and the reason for the clock.
//
// It is time, not a second stability resource (invariant 1): it moves nothing but the day,
// and exposure never reads it. Free: a commit that lands, staking a citation, anything
// already read this shift, mail, notes, man and the readouts.

import { corpus, readableBody } from './game.svelte.ts';
import { session } from './session.svelte.ts';

const OPEN = 4 * 60;
/** 0400 to 1600, in minutes. */
export const SHIFT_MIN = 12 * 60;
/** AMBER says so when this much is left. */
export const LAST_HOUR_MIN = 60;

const WORDS_PER_MIN = 6;
export const SEARCH_MIN = 10;
/** A refused commit goes back through the ledger by hand. */
export const REFUSAL_MIN = 30;

/** The station time, "0725". */
export function clockTime(minutes: number = session.minutes): string {
  const t = OPEN + Math.min(minutes, SHIFT_MIN);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}${String(t % 60).padStart(2, '0')}`;
}

export function shiftOver(): boolean {
  return session.minutes >= SHIFT_MIN;
}

export function wasRead(item: string): boolean {
  return session.read.includes(item);
}

/** What opening `item` costs now: its readable length, to five minutes. Nothing once read. */
export function readingMin(item: string): number {
  if (!corpus[item] || wasRead(item)) return 0;
  const words = readableBody(corpus[item])
    .replace(/⟦[^⟧]*⟧/g, ' ')
    .match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
  return Math.max(5, Math.round(words / WORDS_PER_MIN / 5) * 5);
}
