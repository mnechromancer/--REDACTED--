// Quippy lure copy (quippyLures.ts) — shape + coverage guards, not literary review.
// The load-bearing assertions: the copy covers EXACTLY the corpus's authored lures
// (both directions, so a new lure can't ship silent and a retired one can't leave a
// ghost line), every line names its lure, and the high band honors the bible's §4
// omission rule — the truth is never mentioned there (omission, not suppression).

import { describe, it, expect } from 'vitest';
import { QUIPPY_LURE_LINES, quippyLureLine, QUIPPY_DAY2_GREETING } from '../quippyLures.ts';
import type { Corpus } from '../corpus.ts';
import corpusData from '../../../static/corpus.json';

const corpus = corpusData as unknown as Corpus;

/** Every lured anchor in the shipped corpus, ref → { truth, lure }. */
function luredRefs(): Map<string, { truth: string; lure: string }> {
  const out = new Map<string, { truth: string; lure: string }>();
  for (const file of Object.values(corpus)) {
    for (const a of file.anchors) {
      if (a.lure) out.set(`${file.item}#${a.id}`, { truth: a.truth, lure: a.lure });
    }
  }
  return out;
}

const BANDS = ['low', 'mid', 'high'] as const;

describe('coverage — the copy and the corpus agree on which slots are lured', () => {
  it('every authored lure in the corpus has a copy entry', () => {
    for (const ref of luredRefs().keys()) {
      expect(QUIPPY_LURE_LINES[ref], `missing lure copy for ${ref}`).toBeDefined();
    }
  });

  it('every copy entry points at a real lured anchor', () => {
    const lured = luredRefs();
    for (const ref of Object.keys(QUIPPY_LURE_LINES)) {
      expect(lured.has(ref), `lure copy for ${ref} but no such lured anchor in the corpus`).toBe(
        true
      );
    }
  });
});

describe('shape and register', () => {
  it('each entry carries exactly the three pitching bands, non-empty', () => {
    for (const [ref, lines] of Object.entries(QUIPPY_LURE_LINES)) {
      expect(Object.keys(lines).sort(), ref).toEqual(['high', 'low', 'mid']);
      for (const band of BANDS) {
        expect(lines[band].trim().length, `${ref} ${band}`).toBeGreaterThan(0);
      }
    }
  });

  it('every band line names its lure — the pitch is about the word', () => {
    const lured = luredRefs();
    for (const [ref, lines] of Object.entries(QUIPPY_LURE_LINES)) {
      const lure = lured.get(ref)!.lure.toLowerCase();
      for (const band of BANDS) {
        expect(lines[band].toLowerCase(), `${ref} ${band} does not mention "${lure}"`).toContain(
          lure
        );
      }
    }
  });

  it('the high band omits the truth entirely (§4: omission, not suppression)', () => {
    const lured = luredRefs();
    for (const [ref, lines] of Object.entries(QUIPPY_LURE_LINES)) {
      const truth = lured.get(ref)!.truth.toLowerCase();
      expect(lines.high.toLowerCase(), `${ref} high mentions the truth "${truth}"`).not.toContain(
        truth
      );
    }
  });

  it('calm always — no exclamation marks in lure copy, no mechanics talk', () => {
    for (const [ref, lines] of Object.entries(QUIPPY_LURE_LINES)) {
      for (const band of BANDS) {
        const line = lines[band];
        expect(line, `${ref} ${band}`).not.toContain('!');
        for (const forbidden of ['AMBER', 'citation', 'exposure', 'taint']) {
          expect(line.toLowerCase(), `${ref} ${band} mentions ${forbidden}`).not.toContain(
            forbidden.toLowerCase()
          );
        }
      }
    }
  });
});

describe('quippyLureLine — pure lookup', () => {
  it('returns the band line for a lured ref', () => {
    expect(quippyLureLine('SCP-41B-204#a1', 'low')).toBe(
      QUIPPY_LURE_LINES['SCP-41B-204#a1'].low
    );
    expect(quippyLureLine('SCP-41B-306#a2', 'high')).toBe(
      QUIPPY_LURE_LINES['SCP-41B-306#a2'].high
    );
  });

  it('returns undefined for unlured refs', () => {
    expect(quippyLureLine('SCP-41B-201#a1', 'low')).toBeUndefined(); // on-ramp echo, no lure
    expect(quippyLureLine('REF-01#a1', 'mid')).toBeUndefined(); // shelf, never lured
    expect(quippyLureLine('no-such-ref#a9', 'high')).toBeUndefined();
  });

  it('returns undefined at post-breach — the act has dropped, nothing pitches', () => {
    for (const ref of Object.keys(QUIPPY_LURE_LINES)) {
      expect(quippyLureLine(ref, 'post-breach'), ref).toBeUndefined();
    }
  });
});

describe('the day-2 greeting (F2)', () => {
  it('is one line and names the half-done file by designation', () => {
    expect(QUIPPY_DAY2_GREETING).not.toContain('\n');
    expect(QUIPPY_DAY2_GREETING).toContain('204');
  });

  it('knows but does not offer — no restore/notes/memory pitch (Phase 5)', () => {
    const g = QUIPPY_DAY2_GREETING.toLowerCase();
    for (const forbidden of ['restore', 'notes', 'memory', 'save']) {
      expect(g, `greeting offers "${forbidden}"`).not.toContain(forbidden);
    }
  });
});
