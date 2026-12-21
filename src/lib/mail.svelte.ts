// Mail — the receiving-site cast's whole existence (v3, reset_v3_intake.md §2.3):
// the supervisor who delegated the task, HR boilerplate, facilities noise. Mail is
// the onboarding channel (day 1's brief states the premise) and the day-pacing
// channel. Delivery is day-gated: a message exists once `day <= session.day`.
//
// Rules this module carries:
//  - the receiving cast lives ONLY here, never in the corpus; the 41B cast lives
//    only in the documents (site_41b.md §4).
//  - mail PERSISTS across the 4 PM erasure — it is the site's correspondence, not
//    notes about the batch. (The erasure takes work-product; see session.advanceDay.)
//  - AMBER's voice rules hold: no message ever names or acknowledges Quippy.
//
// Phase-1 scope: the mailbox is authored here in code. The Phase-2 opening pass
// re-authors the real day-1 mail (and may move authoring to the vault if the
// content wants Obsidian editing); the store API is what Phase 2 builds on.

import { SvelteSet } from 'svelte/reactivity';
import { session } from './session.svelte.ts';

export interface MailMessage {
  id: string;
  /** the 4 AM mount that delivers this message (1-based) */
  day: number;
  from: string;
  subject: string;
  body: string;
}

// ── The mailbox (authored; Phase-2 re-authors the opening set) ──────────────
// Voice notes: the supervisor is terse, put-upon, and conspicuously does not say
// how to do the job (nobody knows how). "Transmitted reconstructions survive" is
// stated as procedure trivia, not explained — the mystery is load-bearing.

export const MAILBOX: MailMessage[] = [
  {
    id: 'd1-brief',
    day: 1,
    from: 'REDDING, P. — RECORDS SUPERVISION',
    subject: 'RE: RE: the 0400 consignment (your assignment)',
    body: [
      'You will find a consignment of Site-41B material mounted on your terminal. It arrives',
      'at 0400 daily, on the reel. At 1600 it is erased. So is everything written about it —',
      'cards, pads, chalk, the works. Do not spend the afternoon making notes; the afternoon',
      'does not keep.',
      '',
      'One exception, per the transmittal protocol: a reconstruction committed through the',
      'terminal citation ledger before 1600 stays on file. Nobody upstairs can tell you why',
      'citation is what the erasure respects. It is the only thing that has ever worked, and',
      'it was noticed by accident. Senior staff spent months on annotation. We do not have',
      'months, we have you.',
      '',
      "If you start anywhere, start with the consignment's cover slip. The station's own",
      'reference shelf is mounted under REF designations; it is dull, it is ours, and the',
      'erasure has never touched it. The seniors read the batch and wrote notes. The shelf',
      'they left on the floor. Draw your own conclusions; nobody here has instructions for',
      'you.',
      '',
      'Work what you can, transmit what holds, clock out before 1600. Questions travel up on',
      'the weekly pouch and answers do not travel back down.',
      '— R.',
    ].join('\n'),
  },
  {
    id: 'd1-hr',
    day: 1,
    from: 'PERSONNEL (AUTOMATIC)',
    subject: 'Welcome — term appointment, records section',
    body: [
      'This message confirms your term appointment to the records section. Credentials are',
      'active for the duration of the assignment. Amenities: the corridor urn (coffee, most',
      'days), the reference shelf (do not remove volumes from the floor), and the parking',
      'apron north of the annex. Your predecessor left the desk in good order.',
      '',
      'This message was generated automatically. Replies are filed unread.',
    ].join('\n'),
  },
  {
    id: 'd1-fac',
    day: 1,
    from: 'FACILITIES',
    subject: 'NOTICE: corridor lighting, east wing',
    body: [
      'The east corridor fixtures will be re-ballasted this week. Expect intermittent',
      'darkness between the records room and the loading dock. Facilities regrets the',
      'inconvenience and asks that staff not prop the fire door with the extinguisher again.',
    ].join('\n'),
  },
  {
    id: 'd2-brief',
    day: 2,
    from: 'REDDING, P. — RECORDS SUPERVISION',
    subject: 'consignment, day two',
    body: [
      "Today's mount includes yesterday's material again — it always does — plus new arrivals.",
      'Whatever you transmitted is on file upstairs; nobody has read it, but it is THERE,',
      'which is more than any of your predecessors managed. Keep going.',
      '',
      'If you kept notes yesterday you have already learned what happened to them. The ones',
      'who last in this job are the ones who stop needing them.',
      '— R.',
    ].join('\n'),
  },
  {
    id: 'd2-ferro',
    day: 2,
    from: 'FERRO, L. — RECORDS (NIGHT SHIFT)',
    subject: 'from the other shift',
    body: [
      "you're days. i'm nights. we won't meet — the shifts don't overlap and personnel",
      'likes it that way.',
      '',
      'things nobody told me my first week: the corridor urn is decorative. the dock urn',
      "percolates. the chair with the arms drops on the left, don't trust it. the heater",
      'clicking twice is the heater working.',
      '',
      "mail me if you want. it's quiet at three. everything here is quiet at three.",
      '— f.',
    ].join('\n'),
  },
  {
    id: 'd2-personnel',
    day: 2,
    from: 'PERSONNEL (AUTOMATIC)',
    subject: 'Shift coverage — acknowledgement',
    body: [
      'Records section coverage is noted as continuous: day appointment (you), night',
      'appointment (Ferro, L.). Concurrent presence of term staff is not authorized.',
      '',
      'This message was generated automatically. Replies are filed unread.',
    ].join('\n'),
  },
  {
    id: 'd3-brief',
    day: 3,
    from: 'REDDING, P. — RECORDS SUPERVISION',
    subject: 'consignment, day three',
    body: [
      'Your transmittals are in circulation. One came back down the weekly pouch with a',
      'query slip attached, which I am told is a first for this station. I have always said',
      'answers do not travel down here; nobody warned me about questions.',
      '',
      'Somebody read one. Do not make them read two.',
      '— R.',
    ].join('\n'),
  },
  {
    id: 'd3-fac',
    day: 3,
    from: 'FACILITIES',
    subject: 'NOTICE: corridor lighting, east wing (second attempt)',
    body: [
      'The east corridor was re-ballasted on schedule. Following the re-ballasting, darkness',
      'between the records room and the loading dock has continued to be reported. The',
      'fixtures have been bench-tested and test fine; the darkness is intermittent. A third',
      'attempt will be scheduled when parts allow.',
      '',
      'The fire door has again been found propped, this time with a bound reference volume.',
      'Volumes are not door furniture. The extinguisher has been re-hung.',
    ].join('\n'),
  },
  {
    id: 'd3-ferro',
    day: 3,
    from: 'FERRO, L. — RECORDS (NIGHT SHIFT)',
    subject: 'the reel + coffee (resolved)',
    body: [
      'the reel was already warm when i mounted it. night courier must run early. never met',
      'them. anyway the coffee thing is resolved, see attached diagram (there is no diagram.',
      'two knocks, low on the left. the urn knows).',
      '',
      'nights are fine. tell the heater i said hi.',
      '— f.',
    ].join('\n'),
  },
];

// ── The one reply (sprint B; owner's ruling 2026-12-21: "Yes, one line, once") ──
// The annex does not answer. Once, after the day-3 transmittal of a complete record
// with no Quippy touch, one line comes back up the wire. No instruction, no reward,
// dated 1968. It is not in MAILBOX: no day delivers it, and no other run sees it.
// The ending card prints it (EndState). DRAFT COPY — awaiting the owner's read.
export const ANNEX_REPLY: MailMessage = {
  id: 'annex-1968',
  day: 3,
  from: 'SITE-41B DEEP-RECORDS ANNEX — RECORDS OFFICE',
  subject: 'RE: consignments 41B/108 to 41B/110',
  body: 'Dated 9 November 1968.\nReceived. Third copy agrees.',
};

/**
 * A message as the pane sets it: the source is hard-wrapped, so its lines are joined into
 * paragraphs and the pane does the wrapping (it was doing both — playtest 2026-12-21).
 * Blank lines and the sign-off ("— R.") keep their own line.
 */
export function mailText(body: string): string {
  return body.replace(/(\S)\n(?!\n|— \S{1,3}(?:\n|$))/g, '$1 ');
}

// ── Read-state + delivery ───────────────────────────────────────────────────

const readIds = new SvelteSet<string>();

/** Messages delivered so far (day-gated), newest day last, stable within a day. */
export function deliveredMail(): MailMessage[] {
  return MAILBOX.filter((m) => m.day <= session.day);
}

/** Messages arriving exactly with the given day's mount (the "new mail" notice). */
export function mailArrivingOn(day: number): MailMessage[] {
  return MAILBOX.filter((m) => m.day === day);
}

export function isRead(id: string): boolean {
  return readIds.has(id);
}

export function markRead(id: string): void {
  readIds.add(id);
}

export function unreadCount(): number {
  return deliveredMail().filter((m) => !readIds.has(m.id)).length;
}

/** The read set, for the save (persist.svelte.ts). */
export function readMailIds(): string[] {
  return [...readIds];
}

/** Put a saved read set back. Ids no longer in the mailbox are dropped. */
export function restoreMailRead(ids: readonly string[]): void {
  readIds.clear();
  for (const id of ids) if (MAILBOX.some((m) => m.id === id)) readIds.add(id);
}

/** Fresh run: nothing read. (Mail itself is static content, not run state.) */
export function resetMail(): void {
  readIds.clear();
}
