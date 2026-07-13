// Quippy's behaviour (quippy.svelte.ts, scp_x_bible.md §3–§4): the exposure bands,
// the costed one-click fill, and the escalatory-wrong-word tell (Phase 4 — Question F).
// A slot with no authored `lure` only ever offers the truth (costly, not wrong); a slot
// WITH a lure has Quippy lobby for it as exposure rises (down-ranking, then omitting, the
// true reading), per the §4 band table.

import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadCorpus,
  overlay,
  exposure,
  breaches,
  makeRef,
  anchorOf,
  insert,
} from '../game.svelte.ts';
import {
  quippyBand,
  quippySuggestions,
  day2TellEligible,
  QUIPPY_MID_THRESHOLD,
  QUIPPY_HIGH_THRESHOLD,
} from '../quippy.svelte.ts';
import type { Corpus } from '../corpus.ts';
import { makeCorpus } from './fixtures.ts';
import { session } from '../session.svelte.ts';

const F1_A1 = makeRef('SCP-41B-001', 'a1'); // truth 'alpha'

beforeEach(() => {
  loadCorpus(makeCorpus());
  for (const k of Object.keys(overlay)) delete overlay[k];
  session.day = 1; // v3: the day is the gate (all fixture files are inbound day-1)
  breaches.clear();
  exposure.value = 0;
});

describe('exposure bands (§4)', () => {
  it('is low on a fresh board', () => {
    expect(quippyBand()).toBe('low');
  });

  it('climbs to mid then high as exposure rises', () => {
    exposure.value = QUIPPY_MID_THRESHOLD;
    expect(quippyBand()).toBe('mid');
    exposure.value = QUIPPY_HIGH_THRESHOLD;
    expect(quippyBand()).toBe('high');
  });

  it('any breach forces the post-breach band regardless of exposure', () => {
    exposure.value = 0;
    breaches.add('SCP-41B-001');
    expect(quippyBand()).toBe('post-breach');
  });
});

describe('the offer with NO lure (truth-only, merely costly)', () => {
  it('offers the one truth word', () => {
    const s = quippySuggestions(F1_A1);
    expect(s.map((x) => x.value)).toEqual(['alpha']);
  });

  it('frames the offer harder (recommended) as Quippy curdles', () => {
    expect(quippySuggestions(F1_A1)[0].framing).toBe('dull'); // low band: the boring true one
    exposure.value = QUIPPY_MID_THRESHOLD;
    expect(quippySuggestions(F1_A1)[0].framing).toBe('recommended');
  });
});

describe('the offer WITH a lure (the escalatory wrong-word tell, §4)', () => {
  // Give F1#a1 an authored lure so Quippy has a wrong reading to lobby for.
  beforeEach(() => {
    anchorOf(F1_A1).lure = 'omega'; // the escalatory WRONG word (truth is 'alpha')
  });

  it('low band: surfaces BOTH — the lure plain, the truth as the dull alternate', () => {
    const s = quippySuggestions(F1_A1);
    expect(s.map((x) => x.value)).toEqual(['omega', 'alpha']);
    expect(s[1].framing).toBe('dull'); // the true reading down-framed as boring
  });

  it('mid band: reorders so the lure is the RECOMMENDED reading, truth down-ranked', () => {
    exposure.value = QUIPPY_MID_THRESHOLD;
    const s = quippySuggestions(F1_A1);
    expect(s[0]).toEqual({ value: 'omega', framing: 'recommended' });
    expect(s.find((x) => x.value === 'alpha')?.framing).toBe('dull');
  });

  it('high band: OMITS the true reading entirely — only the lure remains', () => {
    exposure.value = QUIPPY_HIGH_THRESHOLD;
    const s = quippySuggestions(F1_A1);
    expect(s.map((x) => x.value)).toEqual(['omega']);
    expect(s[0].framing).toBe('recommended');
  });

  it('accepting the lure plants a wrong value: contradiction + extra exposure + taint', () => {
    insert(F1_A1, 'omega', 'quippy'); // the player trusts the high-band offer
    expect(overlay[F1_A1]).toMatchObject({ value: 'omega', via: 'quippy', contradicts_truth: true });
    // STRUCK_PENALTY makes a wrong Quippy fill cost more than a right one.
    expect(exposure.value).toBeGreaterThan(anchorOf(F1_A1).exposure_weight);
  });
});

describe('one-click fill is the spend (the costed route)', () => {
  it('a Quippy fill charges exposure where AMBER would not', () => {
    insert(F1_A1, 'alpha', 'quippy'); // what the panel calls
    expect(overlay[F1_A1]).toMatchObject({ via: 'quippy', source: 'inserted' });
    expect(exposure.value).toBeGreaterThan(0);
  });
});

// ── The cross-wipe continuity greeting (Phase 4 F2, timing P4-5) ─────────────
// The tell may only fire when Quippy's impossible memory is TRUE: day 3 exactly
// (204 mounts day 2 — "yesterday" has to exist), the acquaintance predating today's
// wipe, the act not yet curdled past warmth, and 204 genuinely still holding a blank.

describe('day2TellEligible (F2 — the wipe-crossing greeting)', () => {
  // A minimal corpus holding the file the greeting is ABOUT: 204 with one slot.
  const TELL_CORPUS: Corpus = {
    'SCP-41B-204': {
      item: 'SCP-41B-204',
      object_class: 'Safe',
      site: 'Site-41B',
      day: 2,
      entity_self: false,
      xrefs: [],
      breach_effect: { kind: 'corrupt_search' },
      anchors: [
        {
          id: 'a1',
          slot_type: 'agent',
          truth: 'Sze',
          grounding: { kind: 'teaching', citeIn: ['REF-04'] },
          exposure_weight: 2,
        },
      ],
      body: 'records officer (founding): ⟦a1⟧.',
    },
  };

  beforeEach(() => {
    loadCorpus(TELL_CORPUS);
    for (const k of Object.keys(overlay)) delete overlay[k];
    breaches.clear();
    exposure.value = 0;
    session.day = 3;
    session.quippyMetDay = 1;
  });

  it('fires on day 3, met earlier, low/mid band, 204 still blank', () => {
    expect(day2TellEligible('low')).toBe(true);
    expect(day2TellEligible('mid')).toBe(true);
  });

  it('never fires on day 2 — 204 mounted TODAY; the memory would be false (P4-5)', () => {
    session.day = 2;
    expect(day2TellEligible('low')).toBe(false);
  });

  it('never fires when first contact happened this morning (no wipe crossed)', () => {
    session.quippyMetDay = 3;
    expect(day2TellEligible('low')).toBe(false);
  });

  it('never fires before first contact at all', () => {
    session.quippyMetDay = null;
    expect(day2TellEligible('low')).toBe(false);
  });

  it('never fires once the act has curdled (high / post-breach)', () => {
    expect(day2TellEligible('high')).toBe(false);
    expect(day2TellEligible('post-breach')).toBe(false);
  });

  it('never fires once 204 is fully restored — Quippy is only ever RIGHT', () => {
    insert(makeRef('SCP-41B-204', 'a1'), 'Sze', 'amber');
    expect(day2TellEligible('low')).toBe(false);
  });
});
