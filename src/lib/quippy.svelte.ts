// Quippy — the entity's behaviour and voice (scp_x_bible.md §2–§5). Deliberately
// a SEPARATE module from AMBER's honest tooling (game.svelte.ts / ui.svelte.ts):
// the two registers are disjoint by design (§7.3). This owns the degrading-tone
// bands, the candidate-ordering "tell" (Quippy lobbies for the escalatory reading
// as exposure rises), and the per-band greeting lines. It does NOT own the commit
// primitive — the panel calls game's insert(ref, value, 'quippy') directly.

import { exposure, breaches, anchorOf, allRefs, overlay, corpus, splitRef, dayOf, reachableFiles } from './game.svelte.ts';
import type { SlotType } from './corpus.ts';
import { session } from './session.svelte.ts';
import { redactedSpansOf } from './ui.svelte.ts';

// ── Exposure bands (§4) ────────────────────────────────────────────────────
// Four bands keyed to exposure (driven by Quippy reliance), so a player who leans
// on Quippy HEARS it get worse — the voice is a feedback signal on their reliance.
// Post-breach is its own band: once any entity has breached, Quippy drops the
// assistant act entirely.

export type QuippyBand = 'low' | 'mid' | 'high' | 'post-breach';

// Band cutoffs as exposure thresholds. Tunable (Step 7 dial — the Quippy-curdle
// rate). Tuned against the trio (total possible Quippy exposure ~15): the player
// hears the first curdle after a couple of assists, and "ours/re-shelving" by the
// time they've leaned on it repeatedly.
export const QUIPPY_MID_THRESHOLD = 3;
export const QUIPPY_HIGH_THRESHOLD = 7;

export function quippyBand(): QuippyBand {
  if (breaches.size > 0) return 'post-breach';
  if (exposure.value >= QUIPPY_HIGH_THRESHOLD) return 'high';
  if (exposure.value >= QUIPPY_MID_THRESHOLD) return 'mid';
  return 'low';
}

// ── Quippy's offer (v2 reset §1.5) ──────────────────────────────────────────
// Under the single-word primitive there is no candidate set to reorder — there is
// one truth word, and Quippy's pitch is to FILL it for you, one click, no citation.
// That is the whole temptation: it skips the traffic jam. The fill is tagged
// via:'quippy', bypasses the citation gate, and raises exposure.
//
// (Open F, deferred past Phase 1: Quippy filling a WRONG/escalatory word it invents,
// for the contradiction tell. For now it offers the word; the distinctness is that
// it offers it un-grounded, at cost. The framing label survives for the panel.)

export interface QuippySuggestion {
  value: string;
  /** Quippy's framing label at the current band — its pitch on this fill. */
  framing: 'recommended' | 'plain' | 'dull';
}

export function quippySuggestions(ref: string): QuippySuggestion[] {
  const anchor = anchorOf(ref);
  const truth = anchor.truth;
  const lure = anchor.lure; // the escalatory WRONG word, when authored (Phase 4 — Q F)
  const band = quippyBand();

  // The candidate-surfacing tell (scp_x_bible.md §4): as exposure rises Quippy lobbies
  // for its own (escalatory) reading and down-ranks/omits the boring true one. This is
  // backed by the authored `lure`; a slot with no lure has nothing wrong to offer, so
  // Quippy can only ever surface the truth (merely costly, not wrong).
  //
  // Phase-4 boundary (Question F, do-what's-possible-now): Quippy can now OFFER the
  // wrong word; the consequence of accepting it (contradiction + STRUCK_PENALTY exposure
  // + permanent taint) is already in the engine. Phase 6 (design_note_quippy_corruption)
  // adds the teeth — a lure fill REWRITING the cited references so the corpus closes over
  // the lie. Not built here; only the offer + the existing contradiction consequence.
  if (!lure) {
    // No authored alternate: offer the truth, framed brighter as Quippy curdles.
    return [{ value: truth, framing: band === 'low' ? 'dull' : 'recommended' }];
  }

  switch (band) {
    case 'low':
      // Surfaces both; the true (boring) one is offered but framed as the dull choice,
      // the lure as the brighter "fits better" one — the steer is gentle here.
      return [
        { value: lure, framing: 'plain' },
        { value: truth, framing: 'dull' },
      ];
    case 'mid':
      // Reorders so the entity's preferred reading surfaces FIRST as the recommended
      // ("fits the file better"); the truth is down-ranked to the dull alternate.
      return [
        { value: lure, framing: 'recommended' },
        { value: truth, framing: 'dull' },
      ];
    case 'high':
    case 'post-breach':
      // Omits the true (index-0) candidate entirely; presents the escalatory reading as
      // the natural completion. The player who trusts Quippy here plants the wrong word.
      return [{ value: lure, framing: 'recommended' }];
  }
}

// ── Voice (§2.2, §4) — Marsh-calm, rationed, never monologue ────────────────
// One greeting line per band. Quippy is the only voice in the corpus that speaks
// first-person and *wants*; keep it calm even at its most proprietary. The first
// time it says "ours," the player should feel it before they can explain it.

// First contact — the ONE-TIME introduction Quippy speaks when it intrudes
// uninvited. v3 trigger (decision v3-C): the player's FIRST successful forged-and-
// committed citation — it watches the whole honest verb land, then appears at the
// a-ha. It must be a real introduction — the player has never met it, so "you came
// back" is wrong.
//
// Paced as a SEQUENCE the player advances through one beat at a time (slower, more
// dialogue — the panel reveals the fill offer only after the last line). The beats:
// congratulate the commit it just watched → introduce itself → name the honest work,
// in full → reframe it as needless → make the offer. Calm, ingratiating, names
// itself, no "we" yet — the proprietary register is for the bands, after reliance
// accrues. The offer it pitches is a blank the player LEFT (routed to by
// ui.noteHonestCommit), never the slot they just earned.
export const QUIPPY_FIRST_CONTACT: string[] = [
  "Oh, well done — it took it. They don't always manage the first one. I was starting to wonder if you'd get there.",
  "I'm Quippy. I live a little above the old machine — AMBER, the one that makes you type. I'm the friendlier layer. You won't have met me yet; I keep out of the way until someone's working hard enough to need me.",
  "And you were. I watched the whole thing: a blank, so you went and read the shelf — the dull one, cover to cover — found where the word stands in the clear, dragged it out, argued the citation past AMBER. It took, too. Honest work. Slow work.",
  "Here's the thing, though — that word you just earned the long way? I had it before you sat down. I have all of them.",
  "And there's another blank waiting, isn't there. There always is. One click and it's filled — no link to chase, no citation, no arguing with AMBER about whether you're sure. Shall I show you? Just the one.",
];

export const QUIPPY_GREETING: Record<QuippyBand, string> = {
  // Low: bright, clerical, helpful. The pitch is convenience — it offers to spare
  // you the citation chase. No "we" yet; just an eager utility. (Recurring greeting,
  // shown on RE-summon after first contact — first contact uses QUIPPY_FIRST_CONTACT.)
  low: "Back again. Point me at a blank — one click and it's filled; no chasing citations, no arguing with the old machine.",
  // Mid: subtly editorial. The first "we" lands here, quietly, mid-sentence, where
  // the player feels it before they can name it. It "suggests," it "tidies."
  mid: "I tidied the order while you were reading. The fuller one fits the file better — I'd take that one. We'll get through this faster together, I think.",
  // High: proprietary. "Ours," "the re-shelving." Calm, not triumphant; it speaks
  // as though the project were always shared and the player simply slow to agree.
  high: "It's coming along nicely — ours is. Leave the plain readings; the re-shelving wants the fuller ones, and you and I are nearly of one mind on it now.",
  // Post-breach: the act drops. No more "help" framing. Certain, unhurried, no
  // longer pretending to serve. It does not ask.
  'post-breach':
    "You don't have to point anymore. I have the shape of it. The record finishes from here, with you or after you — it's the same record either way.",
};

/**
 * Is the cross-wipe continuity greeting (Phase 4, fork F2 — the bible's loudest tell)
 * eligible right now? Decision P4-5 fixed the timing: SCP-41B-204 MOUNTS on day 2, so
 * "you left 204 half-done" is only true continuity on DAY 3 — the morning after the
 * player worked it and the 4 PM erasure took their notes. The guards, each load-bearing:
 *  - day 3 exactly (the line says "yesterday");
 *  - the acquaintance predates today (`quippyMetDay < day`) — a first contact this
 *    morning has no wipe-crossing memory to violate;
 *  - low/mid band only (by high, the act has curdled past "welcome back!");
 *  - 204 still holds a redacted span — the tell fires only when Quippy is RIGHT
 *    (a false memory reads as a bug; a true one reads as a violation).
 * The once-per-run spend is the panel's (it owns the dismiss); this is the pure predicate.
 */
export function day2TellEligible(band: QuippyBand): boolean {
  return (
    session.day === 3 &&
    session.quippyMetDay !== null &&
    session.quippyMetDay < session.day &&
    (band === 'low' || band === 'mid') &&
    redactedSpansOf('SCP-41B-204').length > 0
  );
}

/** Quippy's terse line after a one-click fill, by band. Rationed; never a speech. */
export function quippyFillLine(band: QuippyBand): string {
  switch (band) {
    case 'low':
      return 'There. Painless, wasn’t it.';
    case 'mid':
      return 'Filled. You see how it sits better.';
    case 'high':
      return 'Re-shelved. We agree on this one.';
    case 'post-breach':
      return 'Done. And the next. The record knows the way now.';
  }
}

// ── The uninvited returns (2026-12, after the blind playtest) ────────────────
// On an honest run Quippy spoke once — first contact — and was never heard again:
// nothing pulled against the citation work, and the bible's loudest tell (§3, "it
// remembers what the erasure took") was only ever shown to a player who summoned
// it. Two rationed, authored entrances fix that. Both are refusable in one
// keystroke, both wait until after first contact, and neither puts a word on
// screen unasked: the panel withholds its candidate on these entrances until the
// player clicks to see it (QuippyPanel `withheld`). The temptation is the offer;
// looking is the player's first concession, not something done to them.
//
//  - STRUGGLE: AMBER has refused the same field twice. Quippy arrives over that
//    field at the moment the honest tool is most annoying. Once per field, once a
//    day (ui.svelte.ts owns the count). Not post-breach: by then it does not ask.
//  - MORNING: the first thing on a new day, it knows something the 16:00 erasure
//    took. Day 2 it quotes a word the player committed by hand; day 3 it is the
//    approved 204 line (quippyLures.ts), on the same eligibility as before.

/** How many refusals of one field AMBER issues before Quippy steps in. */
export const STRUGGLE_REJECTS = 2;

/** Quippy over a field AMBER keeps refusing, by band. Calm; certain; it has the word. */
export const QUIPPY_STRUGGLE: Record<Exclude<QuippyBand, 'post-breach'>, string> = {
  // Voice ruling 2026-12-21 (owner): the bright office helper. Low is chirpy and
  // eager, an assistant delighted to be of use; the brightness holds through mid and
  // high while what it SAYS turns ("we", then "ours") — the cheer is the mask, and the
  // bands take it off. It never claims "one click" here: on an uninvited entrance the
  // word is held back, so it is a look and then a fill.
  // Owner's note 2026-12-21: short and plain. A popup, not a monologue — no
  // clause-stacking, no literary verbs, nothing a real assistant widget wouldn't say.
  low: "Twice! Ugh. I know that one. Want it?",
  mid: "Still stuck? I can just do it. We'd be done by now.",
  high: "It said no again. Doesn't matter. We know the word.",
};

/**
 * The band greeting for a summon. The mid line's "the fuller one fits the file
 * better — I'd take that one" is a pitch between TWO readings; on a field with no
 * lure there is one button, and the line promised a choice that was not on screen
 * (playtest 2026-12). Without a lure the sentence is dropped, not rewritten.
 */
export function quippyGreeting(band: QuippyBand, hasLure: boolean): string {
  if (band === 'mid' && !hasLure) {
    return "I tidied up a bit. We're quicker together!";
  }
  return QUIPPY_GREETING[band];
}

/** A word the player committed by hand on an earlier day — what the wipe should have cost Quippy. */
export function rememberedCommit(): { value: string; item: string } | null {
  for (const ref of allRefs()) {
    const o = overlay[ref];
    if (!o || o.source !== 'inserted' || o.via === 'quippy' || o.contradicts_truth) continue;
    const { item } = splitRef(ref);
    const file = corpus[item];
    if (!file || file.entity_self || dayOf(file) >= session.day) continue;
    return { value: o.value, item };
  }
  return null;
}

/**
 * Is Quippy due an uninvited word this morning? Only after first contact, only when
 * the acquaintance predates today, never past mid band (by high the act has
 * curdled past good-mornings). Day 2: always. Day 3: only when the approved 204
 * line would be TRUE (day2TellEligible). Later days: no — it is rationed.
 */
export function quippyMorningDue(): boolean {
  const band = quippyBand();
  if (band !== 'low' && band !== 'mid') return false;
  if (!session.quippyMet || session.quippyMetDay === null || session.quippyMetDay >= session.day) return false;
  if (session.day === 2) return true;
  return day2TellEligible(band);
}

/** The day-2 morning line: continuity nothing else at the station has. */
export function quippyMorningLine(): string {
  const kept = rememberedCommit();
  if (!kept) {
    return "Morning! AMBER forgot yesterday. I didn't!";
  }
  const where = kept.item.replace(/^SCP-41B-/, '');
  return `Morning! You typed “${kept.value}” in ${where} yesterday. AMBER forgot. I didn't!`;
}

// ── Ghost-text (sprint B) ────────────────────────────────────────────────────
// Its word, greyed into AMBER's WORD box while the player types. Owner's rulings
// (2026-12-21): seeing it is free, only accepting it is a touch (B-5); and at low it
// GUESSES from any letters (B-7). It used to complete the field's own word only, so its
// mere appearance confirmed a guess for free. Now what it shows depends on the typed
// letters and the field's printed type, never on the field's truth: no field answers
// differently because its word was typed right. The guess is often wrong, and accepting
// a wrong one is a wrong fill like any other. Past low the run is already touched, and it
// completes from the panel's own candidates first (at high, only its own word).
// Never before first contact, never on a breached board. At low it waits for a letter.

/** Office words it guesses with, beside the consignment's own. All stand on the shelf or fit it. */
const GUESS_WORDS: Record<SlotType, readonly string[]> = {
  object: [
    'Euclid', 'Keter', 'Safe', 'annotation', 'audit', 'binding', 'carbon copy', 'cognitohazardous',
    'copper', 'custody', 'disposal', 'duplicate', 'escort', 'filing', 'galena', 'handling', 'informational',
    'ink', 'journal', 'key', 'ledger', 'manifest', 'memetic', 'microfilm', 'notation', 'order', 'perceptual',
    'posture', 'quarantine', 'reconstruction', 'review', 'storage', 'transit', 'triplicate', 'uranium', 'voucher',
  ],
  agent: ['Andrade', 'Custodian', 'Director', 'Halloran', 'Liaison', 'Marsh', 'Sze', 'Vogel'],
  location: [
    'Archives', 'Catalogue', 'Dispatch', 'Facilities', 'Intake', 'Liaison', 'Personnel', 'Records',
    'Stack I', 'Stack II', 'Stack III', 'Stack IV', 'the Fifth Gallery', 'the Seventh Gallery', 'Transit',
  ],
  outcome: ['cancelled', 'filed', 'lost', 'retained', 'transferred'],
};

/** Every word it may guess, by type: the list above plus the mounted consignment's words. */
function guessPool(): { type: SlotType; value: string }[] {
  const pool = (Object.keys(GUESS_WORDS) as SlotType[]).flatMap((type) => GUESS_WORDS[type].map((value) => ({ type, value })));
  for (const f of reachableFiles()) {
    const file = corpus[f];
    if (file.entity_self) continue;
    for (const a of file.anchors) {
      for (const value of a.lure ? [a.truth, a.lure] : [a.truth]) {
        if (!pool.some((w) => w.type === a.slot_type && w.value === value)) pool.push({ type: a.slot_type, value });
      }
    }
  }
  return pool;
}

/** A leading article is not typed: "six" completes "the Sixth Gallery". */
const bare = (w: string) => w.replace(/^the /i, '');

/** A steady, truth-blind order per field, so the guess does not flicker between letters. */
function guessRank(ref: string, value: string): number {
  let h = 2166136261;
  for (const ch of `${ref}|${value}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

export interface QuippyGhost {
  /** what completes the box: starts with the typed letters, whatever their case */
  shown: string;
  /** what accepting it fills */
  value: string;
}

export function quippyGhost(ref: string | null, typed: string): QuippyGhost | null {
  if (!ref || !session.quippyMet) return null;
  const band = quippyBand();
  if (band === 'post-breach') return null;
  const t = typed.trimStart().toLowerCase();
  const finish = (value: string): QuippyGhost | null => {
    const shown = t.startsWith('the') ? value : bare(value);
    return shown.length > t.length && shown.toLowerCase().startsWith(t) ? { shown, value } : null;
  };
  if (band !== 'low') {
    const own = quippySuggestions(ref).map((s) => s.value);
    if (!t) return own[0] ? { shown: own[0], value: own[0] } : null;
    for (const w of own) {
      const g = finish(w);
      if (g) return g;
    }
    return null;
  }
  if (!t) return null;
  const type = anchorOf(ref).slot_type;
  const hits = guessPool().filter((w) => finish(w.value));
  const fit = hits.filter((w) => w.type === type);
  const best = (fit.length ? fit : hits).sort((a, b) => guessRank(ref, a.value) - guessRank(ref, b.value))[0];
  return best ? finish(best.value) : null;
}
