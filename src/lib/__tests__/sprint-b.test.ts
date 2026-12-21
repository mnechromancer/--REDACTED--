// Sprint B — temptation. Quippy offers what the player is actually missing.
// Notes back: the forbidden persistence channel (invariant 7), held by the one
// character allowed to offer it, and priced as a touch (invariant 5).

import { describe, it, expect, beforeEach } from 'vitest';
import {
  corpus, splitRef,
  loadCorpus, overlay, exposure, breaches, quippyTouched, offBoard, insert, endState, allRefs, anchorOf,
} from '../game.svelte.ts';
import { session, resetSession, addNote, notesOn } from '../session.svelte.ts';
import { ui, clearWorkspace, clearLog, endShift, morning, notesWanted, takeNotesBack, NOTES_BACK_WEIGHT } from '../ui.svelte.ts';
import { notesLines } from '../os.ts';
import { snapshot, restore } from '../persist.svelte.ts';
import { makeCorpus } from './fixtures.ts';

function fresh(): void {
  loadCorpus(makeCorpus());
  for (const k of Object.keys(overlay)) delete overlay[k];
  exposure.value = 0;
  breaches.clear();
  quippyTouched.clear();
  resetSession();
  session.booting = false;
  clearWorkspace();
  clearLog();
  morning.report = null;
  ui.mode = 'amber';
  ui.quippyReason = 'summon';
}
beforeEach(fresh);

/** Day 1 with notes and an acquaintance, turned over to day 2. */
function dayTwoWithKeptNotes(): void {
  session.quippyMet = true;
  session.quippyMetDay = 1;
  addNote('halloran is in the directory', 'SCP-41B-001');
  addNote('check stack five');
  endShift();
  ui.mode = 'amber'; // dismiss its good-morning
}

describe('notes back — Quippy keeps what 16:00 took', () => {
  it('the wipe still empties the pad; AMBER shows nothing', () => {
    dayTwoWithKeptNotes();
    expect(session.notes).toEqual([]);
    expect(notesLines()[0]).toContain('empty');
    expect(notesOn('SCP-41B-001')).toEqual([]);
    expect(session.kept).toEqual({ day: 1, notes: ['halloran is in the directory', 'check stack five'], noteAt: ['SCP-41B-001', null] });
  });

  it('offers them when the player looks at an empty pad — once a day', () => {
    dayTwoWithKeptNotes();
    expect(notesWanted()).toBe(true);
    expect(ui.mode).toBe('quippy');
    expect(ui.quippyReason).toBe('notes');
    ui.mode = 'amber';
    expect(notesWanted()).toBe(false);
  });

  it('does not offer before first contact, on a breached board, or with a pad in use', () => {
    addNote('x');
    endShift();
    expect(notesWanted()).toBe(false); // never met
    fresh();
    dayTwoWithKeptNotes();
    addNote('today');
    expect(notesWanted()).toBe(false); // the pad is not empty
    fresh();
    dayTwoWithKeptNotes();
    breaches.add('SCP-41B-001');
    expect(notesWanted()).toBe(false);
  });

  it('a shift with no notes leaves it nothing to sell', () => {
    session.quippyMet = true;
    session.quippyMetDay = 1;
    endShift();
    expect(session.kept).toBeNull();
    expect(notesWanted()).toBe(false);
  });

  it('refusing costs nothing', () => {
    dayTwoWithKeptNotes();
    notesWanted();
    ui.mode = 'amber';
    expect(quippyTouched.size).toBe(0);
    expect(exposure.value).toBe(0);
    expect(session.notes).toEqual([]);
  });

  it('taking them restores the pad and its marks, and is a permanent touch', () => {
    dayTwoWithKeptNotes();
    notesWanted();
    expect(takeNotesBack()).toBe(2);
    expect(session.notes).toEqual(['halloran is in the directory', 'check stack five']);
    expect(notesOn('SCP-41B-001')).toEqual(['halloran is in the directory']);
    expect(session.kept).toBeNull();
    expect(quippyTouched.has('quippy:notes:d1')).toBe(true);
    expect(exposure.value).toBe(NOTES_BACK_WEIGHT);
    expect(offBoard.exposure).toBe(NOTES_BACK_WEIGHT);
    expect(takeNotesBack()).toBe(0); // nothing left to take
  });

  it('forecloses the true ending even on a board finished by hand', () => {
    dayTwoWithKeptNotes();
    takeNotesBack();
    for (const ref of allRefs()) {
      if (!ref.startsWith('SCP-41B-000')) insert(ref, anchorOf(ref).truth, 'amber');
    }
    const e = endState();
    expect(e.restored).toBe(e.total);
    expect(e.quippyAssists).toBe(1);
    expect(e.outcome).not.toBe('loop-broken');
  });

  it('its exposure survives later board changes and is one resource with fills', () => {
    dayTwoWithKeptNotes();
    takeNotesBack();
    insert('SCP-41B-001#a1', 'alpha', 'amber');
    expect(exposure.value).toBe(NOTES_BACK_WEIGHT); // an AMBER commit still costs nothing
    insert('SCP-41B-002#a1', 'beta', 'quippy');
    expect(exposure.value).toBeGreaterThan(NOTES_BACK_WEIGHT);
  });

  it('only yesterday is kept: an untaken offer is gone after the next turnover', () => {
    dayTwoWithKeptNotes();
    endShift(); // day 3, no notes written on day 2
    expect(session.kept).toBeNull();
  });

  it('the kept notes, the offer ration and the touch survive a reload', () => {
    dayTwoWithKeptNotes();
    notesWanted();
    ui.mode = 'amber';
    let s = snapshot();
    fresh();
    restore(s);
    expect(session.kept?.notes).toHaveLength(2);
    expect(notesWanted()).toBe(false); // already offered today
    takeNotesBack();
    s = snapshot();
    fresh();
    restore(s);
    expect(exposure.value).toBe(NOTES_BACK_WEIGHT);
    expect(endState().quippyAssists).toBe(1);
    expect(session.notes).toHaveLength(2);
  });
});

// Ghost-text. Owner's ruling 2026-12-21: seeing the grey word is free; accepting it
// is the touch.
import { quippyGhost } from '../quippy.svelte.ts';

describe('ghost-text', () => {
  const ref = () => allRefs()[0];

  it('never shows before first contact', () => {
    const t = anchorOf(ref()).truth;
    expect(quippyGhost(ref(), t[0])).toBeNull();
  });

  it('at low it waits for a letter, then guesses; looking costs nothing', () => {
    session.quippyMet = true;
    expect(quippyGhost(ref(), '')).toBeNull();
    expect(quippyGhost(ref(), 'EU')?.shown).toBe('Euclid');
    expect(quippyGhost(ref(), 'Euclid')).toBeNull(); // nothing left to finish
    expect(quippyGhost(ref(), 'zzz')).toBeNull();
    expect(exposure.value).toBe(0);
    expect(quippyTouched.size).toBe(0);
    expect(overlay[ref()]).toBeUndefined();
  });

  it('at low its appearance proves nothing: the same letters show or not on every field', () => {
    session.quippyMet = true;
    const refs = allRefs().filter((r) => !corpus[splitRef(r).item].entity_self);
    const typed = new Set<string>();
    for (const r of refs) {
      const t = anchorOf(r).truth.replace(/^the /, '').toLowerCase();
      for (let n = 1; n <= t.length; n++) typed.add(t.slice(0, n));
    }
    for (const t of typed) {
      expect(new Set(refs.map((r) => quippyGhost(r, t) !== null)).size, `"${t}"`).toBe(1);
    }
  });

  it('at low the guess does not depend on the truth of the field', () => {
    session.quippyMet = true;
    const a = anchorOf(ref());
    const truth = a.truth;
    // Two words already in its vocabulary: swapping which one is true changes nothing.
    a.truth = 'Keter';
    const was = [...'abcdefghijklmnopqrstuvwxyz'].map((c) => quippyGhost(ref(), c)?.value);
    a.truth = 'Euclid';
    const now = [...'abcdefghijklmnopqrstuvwxyz'].map((c) => quippyGhost(ref(), c)?.value);
    a.truth = truth;
    expect(now).toEqual(was);
  });

  it('completes past a leading article and fills the whole phrase', () => {
    session.quippyMet = true;
    const g = quippyGhost(ref(), 'fif');
    expect(g).toEqual({ shown: 'Fifth Gallery', value: 'the Fifth Gallery' });
    expect(quippyGhost(ref(), 'the fif')?.shown).toBe('the Fifth Gallery');
  });

  it('past low it fills an empty box, and at high only its own word', () => {
    session.quippyMet = true;
    const a = anchorOf(ref());
    a.lure = 'zebra';
    exposure.value = 3;
    expect(quippyGhost(ref(), '')?.value).toBe('zebra');
    expect(quippyGhost(ref(), a.truth[0])?.value).toBe(a.truth);
    exposure.value = 7;
    expect(quippyGhost(ref(), '')?.value).toBe('zebra');
    expect(quippyGhost(ref(), a.truth[0])).toBeNull();
    delete a.lure;
  });

  it('gone on a breached board', () => {
    session.quippyMet = true;
    breaches.add('x');
    expect(quippyGhost(ref(), anchorOf(ref()).truth[0])).toBeNull();
  });
});

import { noteRefusal, dismissQuippy, runReadback } from '../ui.svelte.ts';

describe('the run read back at the ending', () => {
  it('names the hardest field and counts the times Quippy was sent away', () => {
    const [a, b] = allRefs();
    noteRefusal(a, false);
    noteRefusal(b, false); noteRefusal(b, false); noteRefusal(b, false);
    ui.mode = 'quippy'; dismissQuippy();
    session.day = 2;
    ui.mode = 'quippy'; dismissQuippy();
    const lines = runReadback(true);
    expect(lines[0]).toContain(b);
    expect(lines[0]).toContain('Refused 3 times');
    expect(lines[1]).toBe('You sent Quippy away 2 times. The first was day 1.');
  });

  it('a visit that took something is not a refusal of it', () => {
    ui.mode = 'quippy';
    insert(allRefs()[0], anchorOf(allRefs()[0]).truth, 'quippy');
    dismissQuippy();
    expect(session.tally.sentAway).toBe(0);
    expect(runReadback(false)).toEqual(['You never sent Quippy away.']);
    ui.mode = 'quippy'; dismissQuippy();
    expect(runReadback(false)).toEqual(['You sent Quippy away 1 time first.']);
  });

  it('survives a reload', () => {
    noteRefusal(allRefs()[0], false); noteRefusal(allRefs()[0], false);
    ui.mode = 'quippy'; dismissQuippy();
    const s = JSON.parse(JSON.stringify(snapshot()));
    fresh();
    restore(s);
    expect(session.tally.sentAway).toBe(1);
    expect(runReadback(true).length).toBe(2);
  });

  it('a quiet run prints nothing', () => {
    expect(runReadback(true)).toEqual([]);
  });
});

import { summaryOn, summaryTaken, takeSummary, SUMMARY_WEIGHT } from '../ui.svelte.ts';
import { QUIPPY_DIGESTS } from '../quippyDigests.ts';
import realCorpus from '../../../static/corpus.json';

describe('summarize', () => {
  it('nothing before first contact; asking is the touch, once per record', () => {
    expect(summaryOn('SCP-41B-001')).toBeNull();
    session.quippyMet = true;
    QUIPPY_DIGESTS['SCP-41B-001'] = ['a', 'b', 'c'];
    expect(summaryOn('SCP-41B-001')).toEqual(['a', 'b', 'c']);
    expect(exposure.value).toBe(0); // the offer costs nothing
    expect(takeSummary('SCP-41B-001')).toEqual(['a', 'b', 'c']);
    expect(exposure.value).toBe(SUMMARY_WEIGHT);
    expect(summaryTaken('SCP-41B-001')).toBe(true);
    takeSummary('SCP-41B-001');
    expect(exposure.value).toBe(SUMMARY_WEIGHT);
    // it fills nothing, and still forecloses the true ending
    for (const r of allRefs()) insert(r, anchorOf(r).truth, 'amber');
    expect(endState().outcome).not.toBe('loop-broken');
    delete QUIPPY_DIGESTS['SCP-41B-001'];
  });

  it('every inbound record but the self-file has three lines, and none carries a word a field is asking for', () => {
    const files = Object.values(realCorpus as unknown as Record<string, { item: string; collection?: string; entity_self?: boolean; anchors: { truth: string }[] }>);
    const inbound = files.filter((f) => f.collection !== 'local' && !f.entity_self);
    const truths = files.flatMap((f) => f.anchors.map((a) => a.truth.toLowerCase()));
    expect(inbound.length).toBeGreaterThan(0);
    for (const f of inbound) {
      const d = QUIPPY_DIGESTS[f.item];
      expect(d, f.item).toBeDefined();
      expect(d.length, f.item).toBe(3);
      for (const line of d) {
        expect(line.length, line).toBeLessThanOrEqual(90);
        for (const t of truths) expect(new RegExp(`\\b${t}\\b`, 'i').test(line), `${f.item}: "${line}" carries "${t}"`).toBe(false);
      }
    }
  });
});

import { ANNEX_REPLY, MAILBOX } from '../mail.svelte.ts';
describe('the 1968 reply', () => {
  it('is one line, dated 1968, and no day delivers it', () => {
    expect(ANNEX_REPLY.body).toContain('1968');
    expect(ANNEX_REPLY.body.split('\n').length).toBe(2);
    expect(MAILBOX.some((m) => m.id === ANNEX_REPLY.id)).toBe(false);
    expect(/quippy/i.test(ANNEX_REPLY.body + ANNEX_REPLY.from + ANNEX_REPLY.subject)).toBe(false);
  });
});
