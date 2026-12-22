// Quippy — the entity's behaviour and voice (scp_x_bible.md §2–§5). Deliberately
// a SEPARATE module from AMBER's honest tooling (game.svelte.ts / ui.svelte.ts):
// the two registers are disjoint by design (§7.3). This owns the degrading-tone
// bands, the candidate-ordering "tell" (Quippy lobbies for the escalatory reading
// as exposure rises), and the per-band greeting lines. It does NOT own the commit
// primitive — the panel calls game's insert(ref, value, 'quippy') directly.

import { exposure, breaches, anchorOf, allRefs, overlay, corpus, splitRef, dayOf, reachableFiles, collectionOf } from './game.svelte.ts';
import type { SlotType } from './corpus.ts';
import { session } from './session.svelte.ts';
import { redactedSpansOf } from './ui.svelte.ts';
import { quippyAsk } from './quippyAsks.ts';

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

// First contact — the ONE-TIME introduction, on the player's first honest commit
// (decision v3-C). Owner, 2026-12-22: the five-beat pitch was patronising, and it told
// the player something was wrong. Quippy wants to be used, so it behaves like a good
// assistant: one screen, no comment on the player or their work, no claim to have known
// all along. It says what the next blank is asking for, says it has looked, and offers to
// show the result. The word and the record it stands in wait for the click (B-8).
export function quippyFirstContact(ref: string | null): string {
  const hello = "Hi! I'm Quippy, the records assistant.";
  if (!ref) return `${hello} Click a blank and I'll look it up.`;
  const { grounding } = anchorOf(ref);
  const onShelf = grounding.kind === 'teaching' && grounding.citeIn.every((i) => collectionOf(corpus[i]) === 'local');
  return `${hello} ${shortName(ref)} is missing ${quippyAsk(ref)}. I checked ${onShelf ? 'the shelf' : 'the files'} and found it.`;
}

/** "SCP-41B-102#a1" → "102": how it talks about a record. */
export function shortName(ref: string): string {
  return ref.split('#')[0].replace(/^SCP-41B-/, '');
}

/**
 * Where a word it offers actually stands, shown beside the word at the low band. Only the
 * true word has one: a lure stands nowhere, so its button has no source, and past low
 * Quippy stops giving sources at all. That is the fair tell. Null when there is none.
 */
export function quippySource(ref: string, value: string): string | null {
  const a = anchorOf(ref);
  if (quippyBand() !== 'low' || value !== a.truth) return null;
  return a.grounding.kind === 'teaching' ? a.grounding.citeIn.join(', ') : null;
}

export const QUIPPY_GREETING: Record<QuippyBand, string> = {
  // Low: a competent assistant with a result. No "we" yet, and nothing about AMBER
  // being slow or the player being tired. (Every summon after first contact.)
  low: "Here's what I found.",
  // Mid: subtly editorial. The first "we" lands here, quietly, mid-sentence, where
  // the player feels it before they can name it. It "suggests," it "tidies."
  mid: "I put the better one first. We're getting quick at this!",
  // High: proprietary. "Ours," "the re-shelving." Calm, not triumphant; it speaks
  // as though the project were always shared and the player simply slow to agree.
  high: "Our file is coming along nicely. We can skip the plain words now.",
  // Post-breach: the act drops. No more "help" framing. Certain, unhurried, no
  // longer pretending to serve. It does not ask.
  'post-breach':
    "You don't have to click anymore. I'll finish it. It's the same record with or without you.",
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
      return "Done! It's filled in.";
    case 'mid':
      return 'Done! That one fits better.';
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
  low: "I found this one. Want to see it?",
  mid: "I have this one. We can finish it now.",
  high: "It said no again. Doesn't matter. We know the word.",
};

/**
 * The band greeting for a summon. The mid line compares TWO readings; on a field with
 * no lure there is one button, so the comparison goes (playtest 2026-12). With no blank
 * in hand at low there is no result to announce either.
 */
export function quippyGreeting(band: QuippyBand, hasLure: boolean, hasBlank = true): string {
  if (band === 'low' && !hasBlank) return 'Hi!';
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

/**
 * The day-2 morning line. It remembers what 16:00 erased and offers that as service:
 * the tell is in the plain fact, and Quippy never points at it.
 */
export function quippyMorningLine(): string {
  const n = Object.values(corpus).filter(
    (f) => !f.entity_self && collectionOf(f) === 'inbound' && dayOf(f) === session.day,
  ).length;
  const today = n === 0 ? '' : ` ${n} new file${n === 1 ? '' : 's'} today.`;
  const kept = rememberedCommit();
  if (!kept) return `Morning!${today} I can pick up where you left off yesterday.`;
  return `Morning! You put “${kept.value}” in ${kept.item.replace(/^SCP-41B-/, '')} yesterday.${today}`;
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
