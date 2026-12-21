// The shift clock (sprint C): what takes time, what 1600 stops, and the proof that the
// real corpus is still solvable by AMBER alone with the clock running.
import { describe, it, expect, beforeEach } from 'vitest';
import corpusData from '../../../static/corpus.json';
import type { Corpus } from '../corpus.ts';
import { loadCorpus, overlay, corpus, exposure, anchorOf, splitRef, commitWithCitations, endState, insert, isReachable, resolveSlot, quippyTouched } from '../game.svelte.ts';
import { session, resetSession, beginSession } from '../session.svelte.ts';
import { SHIFT_MIN, SEARCH_MIN, REFUSAL_MIN, clockTime, readingMin, shiftOver, wasRead } from '../clock.ts';
import { ui, openFile, spend, announceClock, endShift, terminal, clearLog, clearWorkspace, nudge, spansOf, dismissQuippy, beginPrepare } from '../ui.svelte.ts';
import { concordance } from '../concordance.ts';
import { quippySuggestions } from '../quippy.svelte.ts';
import { snapshot, restore } from '../persist.svelte.ts';

const REAL = corpusData as unknown as Corpus;
const logged = () => terminal.lines.map((l) => l.text).join('\n');

beforeEach(() => {
  loadCorpus(REAL);
  for (const k of Object.keys(overlay)) delete overlay[k];
  quippyTouched.clear();
  resetSession();
  beginSession();
  clearWorkspace();
  clearLog();
  announceClock(); // drop anything the last test left unsaid
  clearLog();
  ui.mode = 'amber';
  ui.activeFile = null;
  exposure.value = 0;
});

describe('what takes time', () => {
  it('reading does, once a shift, by length', () => {
    expect(clockTime()).toBe('0400');
    const cost = readingMin('REF-01');
    expect(cost).toBeGreaterThan(readingMin('SCP-41B-101'));
    openFile('REF-01');
    expect(session.minutes).toBe(cost);
    expect(logged()).toContain(`open REF-01 · ${cost} min`);
    openFile('REF-01');
    expect(session.minutes).toBe(cost);
  });
  it('a record nobody has delivered takes none', () => {
    expect(openFile('SCP-41B-301')).toBe(false);
    expect(session.minutes).toBe(0);
  });
  it('a restored word does not change what a record costs', () => {
    const before = readingMin('SCP-41B-302');
    insert('SCP-41B-302#a1', 'the Sixth Gallery', 'amber');
    expect(readingMin('SCP-41B-302')).toBe(before);
  });
  it('Quippy takes none, and AMBER time is never exposure', () => {
    spend(300);
    expect(exposure.value).toBe(0);
    const at = session.minutes;
    insert('SCP-41B-101#a1', 'Euclid', 'quippy');
    expect(session.minutes).toBe(at);
  });
});

describe('1600', () => {
  it('work begun before it finishes; nothing new starts after', () => {
    session.minutes = SHIFT_MIN - 5;
    expect(openFile('REF-01')).toBe(true);
    expect(clockTime()).toBe('1600');
    expect(logged()).toContain('1600 — SHIFT OVER');
    expect(openFile('REF-02')).toBe(false);
    expect(ui.activeFile).toBe('REF-01');
    expect(spend(SEARCH_MIN)).toBe(false);
    expect(openFile('REF-01')).toBe(true); // already read
  });
  it('warns once at 1500 and says 1600 once', () => {
    spend(SHIFT_MIN - 55);
    announceClock();
    announceClock();
    spend(60);
    announceClock();
    announceClock();
    expect(terminal.lines.filter((l) => l.text.includes('closes at 1600')).length).toBe(1);
    expect(terminal.lines.filter((l) => l.text.includes('SHIFT OVER')).length).toBe(1);
  });
  it('Quippy is still open: it nudges, and a fill still lands', () => {
    session.quippyMet = true;
    beginPrepare('SCP-41B-102#a1');
    spend(SHIFT_MIN);
    announceClock();
    expect(nudge.kind).toBe('late');
    insert('SCP-41B-102#a1', quippySuggestions('SCP-41B-102#a1')[0].value, 'quippy');
    expect(resolveSlot('SCP-41B-102#a1').state).not.toBe('redacted');
  });
  it('the next day starts at 0400 with nothing read, and says what carried over', () => {
    openFile('REF-01');
    spend(SHIFT_MIN);
    endShift();
    expect(clockTime()).toBe('0400');
    expect(session.day).toBe(2);
    expect(wasRead('REF-01')).toBe(false);
    expect(logged()).toContain('4 outstanding field(s) carried over.');
    expect(isReachable('SCP-41B-101')).toBe(true);
  });
  it('survives a reload', () => {
    openFile('REF-01');
    const s = JSON.parse(JSON.stringify(snapshot()));
    const at = session.minutes;
    resetSession();
    expect(restore(s)).toBe(true);
    expect(session.minutes).toBe(at);
    expect(wasRead('REF-01')).toBe(true);
    delete s.session.minutes;
    delete s.session.read;
    expect(restore(s)).toBe(true); // a save from before the clock
    expect(session.minutes).toBe(0);
  });
});

// Play the real corpus through the timed verbs. `refusals` wrong words per field first;
// `readAll` reads the whole desk and shelf each morning before working.
function play(opts: { refusals: number; readAll: boolean }): { day: number; closes: string[] } {
  const closes: string[] = [];
  for (let guard = 0; guard < 30; guard++) {
    const files = Object.values(corpus).filter((f) => isReachable(f.item));
    if (opts.readAll) for (const f of files) if ((f.day ?? 1) === session.day || f.collection === 'local') openFile(f.item);
    for (const f of files) {
      if (f.entity_self || f.collection === 'local') continue;
      for (const ref of spansOf(f.item)) {
        if (resolveSlot(ref).state !== 'redacted') continue;
        solve(ref, opts.refusals);
      }
    }
    closes.push(clockTime());
    endShift();
    if (ui.mode === 'quippy') dismissQuippy();
    if (session.transmitted) return { day: session.day, closes };
  }
  throw new Error('never finished');
}
function solve(ref: string, refusals: number): void {
  const a = anchorOf(ref);
  const item = splitRef(ref).item;
  if (!openFile(item)) return;
  for (let i = 0; i < refusals; i++) if (!spend(REFUSAL_MIN)) return;
  if (!spend(SEARCH_MIN)) return;
  const need = a.grounding.kind === 'inference' ? a.grounding.threshold : 1;
  const hits = concordance(a.truth.replace(/^the /i, '')).filter((h) => h.item !== item);
  const seen = new Set<string>();
  const cites = hits.filter((h) => !seen.has(h.item + h.snippet) && seen.add(h.item + h.snippet)).sort((x, y) => readingMin(x.item) - readingMin(y.item)).slice(0, need);
  for (const c of cites) if (!openFile(c.item)) return;
  if (shiftOver()) return;
  const r = commitWithCitations(ref, a.truth, cites.map((c) => ({ item: c.item, text: c.snippet })));
  expect(r.ok, ref).toBe(true);
}

describe('the real corpus is winnable by AMBER alone inside the clock', () => {
  it('an operator who works straight through finishes in three days', () => {
    const r = play({ refusals: 0, readAll: false });
    console.log('straight', r.closes);
    expect(r.day).toBe(3);
    expect(endState().outcome).toBe('loop-broken');
  });
  it('one who reads everything first still finishes, a day late', () => {
    const r = play({ refusals: 0, readAll: true });
    console.log('thorough', r.closes);
    expect(r.day).toBe(4);
    expect(endState().outcome).toBe('loop-broken');
  });
  it('one who is refused twice on every field still finishes', () => {
    const r = play({ refusals: 2, readAll: true });
    console.log('refused', r.closes);
    expect(endState().outcome).toBe('loop-broken');
  });
});
