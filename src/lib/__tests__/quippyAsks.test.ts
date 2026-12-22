// B-8: Quippy's showcase. It shows it understood the blank; it never shows the word,
// the source or a judgement of the player until it is asked.
import { describe, it, expect, beforeEach } from 'vitest';
import type { Corpus } from '../corpus.ts';
import corpusData from '../../../static/corpus.json';
import { loadCorpus, overlay, exposure, breaches, quippyTouched, insert, anchorOf } from '../game.svelte.ts';
import { session, resetSession } from '../session.svelte.ts';
import { ui, noteHonestCommit, nextBlankFor, quippyGoTo, dismissQuippy } from '../ui.svelte.ts';
import { QUIPPY_ASKS } from '../quippyAsks.ts';
import {
  quippyFirstContact, quippySource, quippySuggestions, quippyMorningLine,
  QUIPPY_GREETING, QUIPPY_STRUGGLE, QUIPPY_MID_THRESHOLD,
} from '../quippy.svelte.ts';

const corpus = corpusData as unknown as Corpus;
const inbound = Object.values(corpus).filter((f) => !f.entity_self && f.anchors.length);
const refs = inbound.flatMap((f) => f.anchors.map((a) => ({ ref: `${f.item}#${a.id}`, a })));

beforeEach(() => {
  loadCorpus(corpus);
  for (const k of Object.keys(overlay)) delete overlay[k];
  breaches.clear();
  quippyTouched.clear();
  exposure.value = 0;
  resetSession();
});

describe('what each blank is asking for', () => {
  it('covers every inbound field and nothing else', () => {
    expect(Object.keys(QUIPPY_ASKS).sort()).toEqual(refs.map((r) => r.ref).sort());
  });

  it("never carries the field's word or its lure", () => {
    for (const { ref, a } of refs) {
      const ask = QUIPPY_ASKS[ref].toLowerCase();
      expect(ask, ref).not.toContain(a.truth.toLowerCase());
      if (a.lure) expect(ask, ref).not.toContain(a.lure.toLowerCase());
    }
  });
});

describe('first contact', () => {
  it('names the blank and keeps the word and its source back', () => {
    for (const { ref, a } of refs) {
      const line = quippyFirstContact(ref);
      expect(line, ref).toContain(QUIPPY_ASKS[ref]);
      expect(line.toLowerCase(), ref).not.toContain(a.truth.toLowerCase());
      expect(line, ref).not.toMatch(/REF-\d/);
    }
  });

  it('is free: arriving and looking touch nothing', () => {
    insert('SCP-41B-101#a1', 'Euclid', 'amber');
    noteHonestCommit('SCP-41B-101#a1');
    expect(ui.mode).toBe('quippy');
    quippySuggestions(ui.activeSpan!);
    dismissQuippy();
    expect(quippyTouched.size).toBe(0);
    expect(exposure.value).toBe(0);
  });

  it('nothing it says before it is used grades the player or mentions AMBER, cost or cheating', () => {
    const early = [
      quippyFirstContact(null), quippyFirstContact('SCP-41B-102#a1'),
      QUIPPY_GREETING.low, QUIPPY_STRUGGLE.low, quippyMorningLine(),
    ].join(' ');
    expect(early).not.toMatch(/AMBER|well done|slow|citation|exposure|watch|all of them|one click|cheat|skip/i);
  });
});

describe('the source beside a word', () => {
  it('at low the true word has one and the lure does not', () => {
    const ref = 'SCP-41B-204#a1';
    expect(quippySource(ref, anchorOf(ref).truth)).toBe('REF-04');
    expect(quippySource(ref, anchorOf(ref).lure!)).toBeNull();
  });

  it('past low it stops giving sources', () => {
    exposure.value = QUIPPY_MID_THRESHOLD;
    expect(quippySource('SCP-41B-204#a1', 'Sze')).toBeNull();
  });
});

describe('the next one', () => {
  it('moves to another blank and fills nothing', () => {
    insert('SCP-41B-102#a1', 'Halloran', 'quippy');
    const before = exposure.value;
    const next = nextBlankFor('SCP-41B-102#a1')!;
    expect(next).not.toContain('SCP-41B-000');
    quippyGoTo(next);
    expect(ui.activeSpan).toBe(next);
    expect(ui.quippyReason).toBe('summon');
    expect(exposure.value).toBe(before);
  });

  it('never offers its own file', () => {
    session.day = 1;
    for (const r of refs.filter((r) => corpus[r.ref.split('#')[0]].day === 1 || !corpus[r.ref.split('#')[0]].day)) insert(r.ref, r.a.truth, 'amber');
    expect(nextBlankFor('SCP-41B-104#a1')).toBeNull();
  });
});
