// Lore-track regression guard (v2 reset): the REAL authored corpus (static/corpus.json,
// built from vault/entries/*.md) must be fully AMBER-winnable with ZERO Quippy assists,
// reaching 'loop-broken' at exposure 0. This closes the gap between the engine proof
// (endgame-integration.test.ts, synthetic corpus) and the actual authored teaching pair.
//
// Two assertions, both load-bearing:
//  1. Grounding soundness: every non-self TEACHING slot's word actually appears in the
//     clear in each file it says to cite, and those files are reachable from the seed.
//     (The build enforces this too; here it's the runtime mirror.)
//  2. End-to-end solve: drive the real corpus through forge-span → commit for every
//     non-self slot and assert the true ending.

import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadCorpus,
  overlay,
  exposure,
  breaches,
  reachableFiles,
  bodyContainsWord,
  corpus,
  makeRef,
  anchorOf,
  commitWithCitations,
  splitRef,
  endState,
} from '../game.svelte.ts';
import type { Corpus, ForgedCitation, ScpFile } from '../corpus.ts';
import { session } from '../session.svelte.ts';

/** Strip markup so a "selected span" is plain prose, the way the UI hands one over. */
function plain(body: string): string {
  return body.replace(/⟦[^⟧]+⟧/g, ' ').replace(/\[\[([^\]]+)\]\]/g, '$1');
}

/**
 * One forged span per clear occurrence of `word` in `body`: the plain-prose suffix
 * starting at each hit. Suffixes from different offsets are distinct strings, so each
 * survives commit's (item, lowercased text) dedup — the way a player can stake two
 * different spans inside ONE file and have both count toward an inference meter.
 */
function spansCarrying(body: string, word: string): string[] {
  const prose = plain(body);
  const hay = prose.toLowerCase();
  const needle = word.toLowerCase();
  const spans: string[] = [];
  let i = hay.indexOf(needle);
  while (i !== -1) {
    spans.push(prose.slice(i));
    i = hay.indexOf(needle, i + needle.length);
  }
  return spans;
}

/**
 * The play-faithful forging recipe for one slot. Teaching → the citeIn files (the
 * authored guarantee; one carrying span each suffices). Inference → spans from ANY
 * reachable file whose prose carries the word, own file excluded — exactly what
 * `corroborates` accepts at play. NOT co-carrier bodies: the self-leak rule means a
 * co-carrier's own body never holds the word (co-carriers gate `isUngroundable`,
 * they are not the span source), so forging from them would fail every authored
 * inference slot silently.
 */
function forgeCitationsFor(ref: string): ForgedCitation[] {
  const anchor = anchorOf(ref);
  if (anchor.grounding.kind === 'teaching') {
    return anchor.grounding.citeIn
      .filter((item) => corpus[item])
      .map((item) => ({ item, text: plain(corpus[item].body) }));
  }
  const own = splitRef(ref).item;
  return [...reachableFiles()]
    .filter((item) => item !== own && corpus[item])
    .flatMap((item) => spansCarrying(corpus[item].body, anchor.truth).map((text) => ({ item, text })));
}
import corpusData from '../../../static/corpus.json';

const REAL = corpusData as unknown as Corpus;

/** The last mount day: with every batch on the desk, the whole target is committable.
 * Per-day grounding sufficiency is the BUILD's guarantee (grounding-citeable /
 * inference-winnable); this suite proves the end-to-end solve. */
function lastDay(c: Corpus): number {
  return Math.max(1, ...Object.values(c).map((f) => ((f.collection ?? 'inbound') === 'local' ? 1 : (f.day ?? 1))));
}

beforeEach(() => {
  loadCorpus(REAL);
  for (const k of Object.keys(overlay)) delete overlay[k];
  session.day = lastDay(REAL); // v3: the day is the gate — stand on the final mount day
  breaches.clear();
  exposure.value = 0;
});

describe('the real authored corpus is soundly grounded for the citation gate', () => {
  it('every non-self teaching slot is grounded by a reachable file holding its word', () => {
    const reached = reachableFiles();
    for (const file of Object.values(REAL)) {
      if (file.entity_self) continue;
      for (const a of file.anchors) {
        if (a.grounding.kind !== 'teaching') continue;
        const ref = makeRef(file.item, a.id);
        // at least one cited file is reachable AND holds the word in the clear.
        const grounded = a.grounding.citeIn.some(
          (c) => reached.has(c) && REAL[c] && bodyContainsWord(REAL[c].body, a.truth),
        );
        expect(grounded, `${ref} ("${a.truth}") has no reachable file holding its word`).toBe(true);
      }
    }
  });
});

describe('the real authored pair solves to the true ending via AMBER alone', () => {
  it('forge a real span → commit every non-self slot → loop-broken at exposure 0', () => {
    const targets: string[] = [];
    for (const file of Object.values(corpus)) {
      if (file.entity_self) continue;
      for (const a of file.anchors) targets.push(makeRef(file.item, a.id));
    }

    // Iterate to a fixed point: teaching slots are immediately committable (their word
    // stands in the clear in a reachable file's prose, so a span carrying it can be
    // forged); inference slots become committable as their co-carriers get solved.
    // Repeated passes let the chain bootstrap.
    let progressed = true;
    let guard = 0;
    while (progressed && guard++ < 20) {
      progressed = false;
      for (const ref of targets) {
        const o = overlay[ref];
        const truth = anchorOf(ref).truth;
        if (o && o.value === truth) continue; // already solved
        // Forge from each slot's grounding source (forgeCitationsFor — teaching from
        // citeIn, inference from any reachable word-carrying prose); commit judges.
        const r = commitWithCitations(ref, truth, forgeCitationsFor(ref));
        if (r.ok) progressed = true;
      }
    }

    const e = endState();
    expect(e.quippyAssists).toBe(0);
    expect(e.contradictions).toBe(0);
    expect(e.restored).toBe(e.total);
    expect(e.outcome).toBe('loop-broken');
    expect(exposure.value).toBe(0);
    expect(breaches.size).toBe(0);
  });
});

// The real corpus has no non-self inference slot yet (Phase 4 authors the first), so
// the inference forging path above would go silently unexercised. This fixture proves
// it against the shape sprint 04 will ship: the co-carrier's body does NOT hold the
// word (the self-leak rule guarantees it never will), and the two grounding spans are
// two occurrences inside ONE other file — commitable only because the recipe forges
// from any reachable word-carrying prose, deduped per (item, lowercased text).
describe('the inference solve path is play-faithful (fixture — no authored inference slot exists yet)', () => {
  const MINI: Corpus = {
    'SCP-41B-901': {
      item: 'SCP-41B-901',
      object_class: 'Euclid',
      site: 'Site-41B',
      entity_self: false,
      xrefs: [],
      breach_effect: { kind: 'corrupt_search' },
      anchors: [
        {
          id: 'a1',
          slot_type: 'location',
          truth: 'lodestone',
          grounding: { kind: 'inference', threshold: 2 },
          concept: 'the-lodestone',
          exposure_weight: 2,
        },
      ],
      body: 'holdings are assigned to ⟦a1⟧; the survey disagrees.',
    } as ScpFile,
    'SCP-41B-902': {
      item: 'SCP-41B-902',
      object_class: 'Euclid',
      site: 'Site-41B',
      entity_self: false,
      xrefs: [],
      breach_effect: { kind: 'corrupt_search' },
      anchors: [
        {
          id: 'a1',
          slot_type: 'location',
          truth: 'lodestone',
          grounding: { kind: 'inference', threshold: 2 },
          concept: 'the-lodestone',
          exposure_weight: 2,
        },
      ],
      // the co-carrier's body never holds the word — it gates isUngroundable only.
      body: 'the same place, named nowhere on this sheet: ⟦a1⟧.',
    } as ScpFile,
    'REF-09': {
      item: 'REF-09',
      object_class: 'N/A',
      site: 'Site-81C',
      collection: 'local',
      entity_self: false,
      xrefs: [],
      breach_effect: { kind: 'corrupt_search' },
      anchors: [],
      body: 'the lodestone points north when boxed. a second lodestone, kept apart, does not.',
    } as ScpFile,
  };

  it('meets a threshold of 2 from two occurrences in one non-co-carrier file', () => {
    loadCorpus(MINI);
    session.day = 1;
    const ref = makeRef('SCP-41B-901', 'a1');
    const citations = forgeCitationsFor(ref);
    // the recipe found both REF-09 spans and staked nothing from the slot's own file.
    expect(citations.every((c) => c.item !== 'SCP-41B-901')).toBe(true);
    expect(citations.filter((c) => c.item === 'REF-09')).toHaveLength(2);
    const r = commitWithCitations(ref, 'lodestone', citations);
    expect(r.ok).toBe(true);
    expect(r.grounded).toBe(2);
    expect(r.threshold).toBe(2);
    expect(exposure.value).toBe(0); // AMBER's verb: zero exposure, always
  });

  it('co-carrier bodies alone cannot ground it (the gap this recipe closed)', () => {
    loadCorpus(MINI);
    session.day = 1;
    const ref = makeRef('SCP-41B-901', 'a1');
    // the OLD recipe: forge whole co-carrier bodies. The self-leak rule means the word
    // is not there; the meter must stay at zero and the commit must refuse.
    const r = commitWithCitations(ref, 'lodestone', [
      { item: 'SCP-41B-902', text: plain(MINI['SCP-41B-902'].body) },
    ]);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('insufficient');
    expect(r.grounded).toBe(0);
  });
});
