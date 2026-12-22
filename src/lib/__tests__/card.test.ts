// Redding's card (card.ts): one true next step from wherever the terminal stands, and
// never a word, never the thing in the corner.
import { describe, it, expect, beforeEach } from 'vitest';
import corpusData from '../../../static/corpus.json';
import type { Corpus } from '../corpus.ts';
import { cardStep, FIRST_RECORD, PRIMER, type CardView } from '../card.ts';
import { loadCorpus, corpus } from '../game.svelte.ts';
import { concordance } from '../concordance.ts';
import { MAILBOX } from '../mail.svelte.ts';
import { resetSession } from '../session.svelte.ts';
import {
  beginPrepare,
  blanksToday,
  cancelPrepare,
  prepare,
  captureSelection,
  clearWorkspace,
  forgeCitation,
  spanLabel,
  toggleSelected,
  wordBox,
  workspace,
} from '../ui.svelte.ts';

const base: CardView = {
  commits: 0,
  day: 1,
  briefRead: true,
  mailOpen: false,
  activeFile: FIRST_RECORD,
  blankIn: FIRST_RECORD,
  preparedIn: null,
  citedFrom: [],
  selecting: false,
  word: '',
  refused: null,
  hits: 0,
  primerCost: 60,
  blanksToday: 4,
};
const at = (v: Partial<CardView>) => cardStep({ ...base, ...v });
const onFirst: Partial<CardView> = { preparedIn: FIRST_RECORD };
const onSecond: Partial<CardView> = { commits: 1, preparedIn: 'SCP-41B-102', activeFile: 'SCP-41B-102', blankIn: 'SCP-41B-102' };

describe("Redding's card", () => {
  it('walks the first blank in order', () => {
    const ids = [
      at({ briefRead: false }),
      at({ mailOpen: true }),
      at({}),
      at(onFirst),
      at({ ...onFirst, activeFile: PRIMER }),
      at({ ...onFirst, activeFile: PRIMER, selecting: true }),
      at({ ...onFirst, activeFile: PRIMER, citedFrom: [PRIMER] }),
      at({ ...onFirst, activeFile: PRIMER, citedFrom: [PRIMER], word: 'x' }),
    ].map((s) => s?.id);
    expect(ids).toEqual(['mail', 'first-record', 'prepare', 'primer', 'pick', 'cite', 'word', 'initiate']);
  });

  it('teaches the search on the second, then stays for the day', () => {
    const ids = [
      at({ commits: 1, blankIn: null }),
      at({ ...onSecond, preparedIn: null }),
      at(onSecond),
      at({ ...onSecond, hits: 4 }),
      at({ ...onSecond, hits: 4, citedFrom: ['SCP-41B-102'] }),
      at({ ...onSecond, hits: 4, citedFrom: ['REF-04'] }),
      at({ commits: 2 }),
      at({ commits: 4, blanksToday: 0 }),
      at({ day: 2 }),
    ].map((s) => s?.id);
    expect(ids).toEqual(['next', 'prepare', 'search', 'hits', 'own-record', 'word', 'done', 'end', undefined]);
  });

  it('a player who starts on another record gets the search, not the class volume', () => {
    expect(at({ preparedIn: 'SCP-41B-103', activeFile: 'SCP-41B-103' })?.id).toBe('search');
  });

  it('a player reading elsewhere with nothing prepared is told to prepare first', () => {
    expect(at({ activeFile: PRIMER })?.text).toMatch(/^First press/);
  });

  it('says which half was wrong after a refusal', () => {
    expect(at({ ...onFirst, citedFrom: [PRIMER], word: 'Keter', refused: 'wrong-word' })?.id).toBe('wrong-word');
    expect(at({ ...onFirst, citedFrom: ['REF-02'], word: 'Euclid', refused: 'uncited' })?.id).toBe('no-proof');
  });

  it('never gives the word: the three classes are named together or not at all', () => {
    loadCorpus(corpusData as Corpus);
    const views: Partial<CardView>[] = [];
    for (const commits of [0, 1, 2])
      for (const preparedIn of [null, FIRST_RECORD, 'SCP-41B-102', 'SCP-41B-103', 'SCP-41B-104'])
        for (const activeFile of [FIRST_RECORD, PRIMER, 'SCP-41B-102'])
          for (const refused of [null, 'wrong-word', 'uncited'])
            for (const citedFrom of [[], [PRIMER]])
              for (const hits of [0, 3]) views.push({ commits, preparedIn, activeFile, refused, citedFrom, hits });
    const truths = Object.values(corpus).flatMap((f) => f.anchors.map((a) => a.truth.toLowerCase()));
    for (const v of views) {
      const s = at(v)!;
      const said = `${s.text} ${s.command?.line ?? ''} ${s.command?.note ?? ''}`.toLowerCase();
      expect(said).not.toContain('quippy');
      expect(said).not.toContain('—');
      const named = truths.filter((t) => new RegExp(`\\b${t}\\b`).test(said));
      if (named.length) expect(said).toContain('safe, euclid, keter');
    }
  });

  it('its advice works on the real records', () => {
    loadCorpus(corpusData as Corpus);
    resetSession();
    // the job title printed beside the second blank turns up the directory
    const hits = concordance('records clerk').filter((h) => h.item !== 'SCP-41B-102');
    expect(hits.some((h) => h.item === 'REF-04' && /halloran/i.test(h.snippet))).toBe(true);
    expect(corpus[FIRST_RECORD].body).toMatch(/\*\*6\. CLASS OF RECORD:\*\* ⟦a1⟧\s+\*\*7\./);
  });

  it("the supervisor's first message gives no word away either", () => {
    expect(MAILBOX[0].body).not.toMatch(/euclid|keter|quippy|halloran|memetic|triplicate/i);
    expect(MAILBOX[0].body).toContain(FIRST_RECORD);
  });
});

describe('the WORD box after a refusal', () => {
  const cite = (text: string) => {
    captureSelection(PRIMER, text);
    forgeCitation();
  };
  beforeEach(() => {
    loadCorpus(corpusData as Corpus);
    resetSession();
    clearWorkspace();
    wordBox.word = '';
    wordBox.refused = null;
    beginPrepare('SCP-41B-101#a1');
  });

  it('a refused word goes when new evidence is cited, so the next is not typed onto it', () => {
    cite('Keter');
    wordBox.word = 'Keter';
    wordBox.refused = 'wrong-word';
    cite('Euclid');
    expect(wordBox).toEqual({ word: '', refused: null });
  });

  it('a right word refused for its citation stays', () => {
    cite('Keter');
    wordBox.word = 'Euclid';
    wordBox.refused = 'uncited';
    cite('Euclid');
    expect(wordBox).toEqual({ word: 'Euclid', refused: null });
    wordBox.refused = 'uncited';
    toggleSelected(0);
    expect(wordBox.refused).toBeNull();
    expect(workspace.citations.length).toBe(2);
  });

  it('a line cited before PREPARE comes ticked; one cited for an earlier field does not', () => {
    cite('Keter'); // for 101, prepared in beforeEach
    cancelPrepare();
    cite('Euclid'); // nothing prepared
    beginPrepare('SCP-41B-101#a1');
    expect(prepare.selected).toEqual([1]);
    cancelPrepare();
    beginPrepare('SCP-41B-102#a1');
    expect(prepare.selected).toEqual([]);
  });

  it('the header counts the blanks on the desk, not the ones still to come', () => {
    expect(blanksToday()).toBe(4);
  });

  it('a field is named by its record and number only', () => {
    expect(spanLabel('SCP-41B-101#a1')).toBe('SCP-41B-101#a1');
  });
});
