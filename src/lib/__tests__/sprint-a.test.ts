// Sprint A — the floor (2026-12): save/resume, command recall + completion, the
// docket, citation slips, visible notes, the morning report. Each block also pins
// the invariant the feature presses on:
//   - a save is the page surviving a reload, never work-product surviving 16:00;
//   - recall is work-product (it holds the operator's own words);
//   - completion and the docket never surface a word or a source (AMBER never
//     volunteers).

import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadCorpus,
  overlay,
  exposure,
  breaches,
  quippyTouched,
  insert,
  commitWithCitations,
  endState,
  allRefs,
  anchorOf,
} from '../game.svelte.ts';
import { session, resetSession, addNote, notesOn } from '../session.svelte.ts';
import {
  ui,
  terminal,
  log,
  clearLog,
  clearWorkspace,
  workspace,
  prepare,
  beginPrepare,
  history,
  pushHistory,
  endShift,
  morning,
  noteRefusal,
  struggleSnapshot,
  openFile,
  runEnded,
} from '../ui.svelte.ts';
import { markRead, isRead, resetMail } from '../mail.svelte.ts';
import { snapshot, restore, readSave, writeSave, clearSave, SAVE_KEY, type Snapshot } from '../persist.svelte.ts';
import { complete, COMMANDS } from '../complete.ts';
import { docketLines, slipLines, manifestLines, notesLines } from '../os.ts';
import { manIndex } from '../manpages.ts';
import { makeCorpus } from './fixtures.ts';

const F1 = 'SCP-41B-001#a1'; // 'alpha', grounded where "alpha" stands in SCP-41B-002
const F2 = 'SCP-41B-002#a1'; // 'beta', grounded in SCP-41B-001
const ALPHA_SPAN = { item: 'SCP-41B-002', text: 'the holding alpha names' };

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
  resetMail();
  morning.report = null;
  ui.mode = 'amber';
  ui.activeFile = null;
  ui.activeSpan = null;
}

/** A Storage stand-in. */
function memStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

/** Everything a reload must give back, as comparable data. */
function runState() {
  const s = snapshot();
  return { ...s, savedAt: 0, exposure: exposure.value, breached: breaches.size, end: endState() };
}

beforeEach(fresh);

describe('save and resume — a reload restores the run', () => {
  it('round-trips a mid-shift run through storage, byte for byte', () => {
    openFile('SCP-41B-001');
    expect(commitWithCitations(F1, 'alpha', [ALPHA_SPAN]).ok).toBe(true);
    insert('SCP-41B-002#a2', 'omega', 'quippy'); // a wrong, tainting fill
    addNote('alpha is in 002', 'SCP-41B-001');
    workspace.citations.push({ item: 'SCP-41B-001', text: 'the record beta is catalogued' });
    beginPrepare(F2);
    prepare.selected.push(0);
    pushHistory('xref alpha');
    markRead('d1-brief');
    log('COMMIT OK', 'ok');
    session.quippyMet = true;
    session.quippyMetDay = 1;

    const before = runState();
    const store = memStore();
    writeSave(store);

    fresh(); // the reload: every store back to a new run
    expect(Object.keys(overlay)).toHaveLength(0);
    const saved = readSave(store);
    expect(saved).not.toBeNull();
    expect(restore(saved!)).toBe(true);

    expect(runState()).toEqual(before);
    expect(prepare.ref).toBe(F2);
    expect(notesOn('SCP-41B-001')).toEqual(['alpha is in 002']);
    expect(quippyTouched.size).toBe(1);
    expect(overlay['SCP-41B-002#a2'].contradicts_truth).toBe(true);
    expect(exposure.value).toBeGreaterThan(0); // re-derived, not stored
  });

  it('restores mid-PREPARE with the pinned field and its selected stakes', () => {
    workspace.citations.push(ALPHA_SPAN);
    beginPrepare(F1);
    prepare.selected.push(0);
    const s = snapshot();
    fresh();
    restore(s);
    expect(prepare.ref).toBe(F1);
    expect(commitWithCitations(F1, 'alpha', prepare.selected.map((i) => workspace.citations[i])).ok).toBe(true);
  });

  it('restores an ended run as ended', () => {
    for (const ref of allRefs()) {
      if (ref.startsWith('SCP-41B-000')) continue;
      insert(ref, anchorOf(ref).truth, 'amber');
    }
    endShift();
    expect(session.transmitted).toBe(true);
    const s = snapshot();
    fresh();
    restore(s);
    expect(session.transmitted).toBe(true);
    expect(endState().outcome).toBe('loop-broken');
  });

  it('never restores the overlay open', () => {
    ui.mode = 'quippy';
    const s = snapshot();
    fresh();
    restore(s);
    expect(ui.mode).toBe('amber');
  });

  it('keeps the taint: a reload is not a redemption', () => {
    insert(F1, 'alpha', 'quippy');
    const s = snapshot();
    fresh();
    restore(s);
    expect(quippyTouched.has(F1)).toBe(true);
    expect(endState().quippyAssists).toBe(2); // the fill and its ripple to 003#a1
  });

  it('keeps the struggle ration: a reload does not buy a second interruption', () => {
    session.quippyMet = true;
    noteRefusal(F1, false);
    expect(noteRefusal(F1, false)).toBe(true);
    ui.mode = 'amber';
    const s = snapshot();
    fresh();
    session.quippyMet = true;
    restore(s);
    expect(struggleSnapshot().spent).toBe(true);
    noteRefusal(F2, false);
    expect(noteRefusal(F2, false)).toBe(false);
  });

  it('a save taken after 16:00 holds none of the work-product the wipe took', () => {
    addNote('remember: alpha', 'SCP-41B-001');
    workspace.citations.push(ALPHA_SPAN);
    pushHistory('xref alpha');
    log('amber> xref alpha', 'echo');
    endShift();
    const snap = snapshot();
    // The note is gone from everything AMBER owns. The one copy left is Quippy's
    // (sprint B, session.kept) — which is the point of it, and not AMBER's to read.
    expect(snap.session.kept?.notes).toEqual(['remember: alpha']);
    snap.session.kept = null;
    const json = JSON.stringify(snap);
    expect(json).not.toContain('remember: alpha');
    expect(json).not.toContain('xref alpha');
    expect(json).not.toContain('the holding alpha names');
  });

  it('is tolerant of a corpus that changed under the save', () => {
    insert(F1, 'alpha', 'amber');
    const s = snapshot();
    s.overlay['SCP-41B-999#a1'] = { anchor_ref: 'SCP-41B-999#a1', value: 'ghost', source: 'inserted', via: 'amber' };
    s.overlay[F2] = { anchor_ref: F2, value: 'not-beta', source: 'inserted', via: 'amber' }; // truth moved
    s.ui.activeFile = 'SCP-41B-999';
    s.workspace.push({ item: 'SCP-41B-999', text: 'gone' });
    fresh();
    expect(restore(s)).toBe(true);
    expect(Object.keys(overlay).sort()).toEqual([F1, 'SCP-41B-003#a1']); // the commit and its annex
    expect(ui.activeFile).toBeNull();
    expect(workspace.citations).toHaveLength(0);
  });

  it('rejects what it cannot read and leaves the fresh run standing', () => {
    expect(restore({ v: 99 } as unknown as Snapshot)).toBe(false);
    expect(restore(null as unknown as Snapshot)).toBe(false);
    const store = memStore();
    store.setItem(SAVE_KEY, '{not json');
    expect(readSave(store)).toBeNull();
    expect(session.day).toBe(1);
  });

  it('clearSave erases the run; a store that throws is survived', () => {
    const store = memStore();
    writeSave(store);
    expect(readSave(store)).not.toBeNull();
    clearSave(store);
    expect(readSave(store)).toBeNull();
    const hostile = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
      removeItem: () => { throw new Error('denied'); },
    };
    expect(() => writeSave(hostile)).not.toThrow();
    expect(readSave(hostile)).toBeNull();
    expect(() => clearSave(hostile)).not.toThrow();
  });

  it('restores read mail', () => {
    markRead('d1-brief');
    const s = snapshot();
    fresh();
    restore(s);
    expect(isRead('d1-brief')).toBe(s.mailRead.includes('d1-brief'));
  });
});

describe('command recall — work-product, gone at 16:00', () => {
  it('keeps typed lines in order, collapsing an immediate repeat', () => {
    pushHistory('open ref-01');
    pushHistory('open ref-01');
    pushHistory('xref alpha');
    expect(history.lines).toEqual(['open ref-01', 'xref alpha']);
  });

  it('does not survive the turnover (it holds the operator own words)', () => {
    pushHistory('note alpha is the word');
    endShift();
    expect(history.lines).toHaveLength(0);
  });
});

describe('Tab completion — commands and listed designations, never words', () => {
  const holdings = ['SCP-41B-101', 'SCP-41B-102', 'REF-01'];
  const consignment = ['SCP-41B-101', 'SCP-41B-102'];
  const c = (line: string) => complete(line, holdings, consignment, manIndex());

  it('completes a unique command name', () => {
    expect(c('ver').line).toBe('verify ');
    expect(c('doc').line).toBe('docket ');
  });

  it('lists the candidates of an ambiguous prefix and extends to their common stem', () => {
    const r = c('no');
    expect(r.options).toEqual(['note', 'notes']);
    expect(r.line).toBe('note');
  });

  it('completes a designation for open / diff, case-insensitively', () => {
    expect(c('open ref').line).toBe('open REF-01 ');
    expect(c('open scp').line).toBe('open SCP-41B-10');
    expect(c('open scp').options).toEqual(['SCP-41B-101', 'SCP-41B-102']);
    expect(c('diff REF-01 scp-41b-102').line).toBe('diff REF-01 SCP-41B-102 ');
  });

  it('never completes a record that is not among the holdings passed in', () => {
    expect(c('open SCP-41B-2')).toEqual({ line: 'open SCP-41B-2', options: [] });
  });

  it('completes nothing for verbs that take the operator own words', () => {
    for (const line of ['xref al', 'note al', 'grep be', 'mail f', 's ga']) {
      expect(c(line), line).toEqual({ line, options: [] });
    }
  });

  it('does not know the one name AMBER holds no page for', () => {
    expect(COMMANDS as readonly string[]).not.toContain('quippy');
    expect(c('qui')).toEqual({ line: 'qui', options: [] });
    expect(c('man qui')).toEqual({ line: 'man qui', options: [] });
  });
});

describe('docket — states, never sources, never words', () => {
  it('lists every scheduled field with its state and folds a finished record', () => {
    insert(F1, 'alpha', 'amber');
    const lines = docketLines()!;
    expect(lines[0]).toMatch(/^DOCKET — DAY 1 — \d+ scheduled field\(s\), \d+ requiring work$/);
    expect(lines.some((l) => /SCP-41B-001 · 1\/1 · CLEARED/.test(l))).toBe(true);
    expect(lines.some((l) => /#a1 agent\s+OUTSTANDING/.test(l))).toBe(true);
    expect(lines.some((l) => /SCP-41B-000 · NOT SCHEDULED FOR TRANSMITTAL/.test(l))).toBe(true);
  });

  it('marks an uncited fill and a struck one', () => {
    insert(F1, 'alpha', 'quippy');
    insert('SCP-41B-002#a2', 'omega', 'quippy');
    expect(docketLines('SCP-41B-001')!.join('\n')).toContain('RESTORED · NO CITATION ON FILE');
    expect(docketLines('scp-41b-002')!.join('\n')).toContain('STRUCK · RE-DERIVE');
  });

  it('prints no truth word, no lure, and no value — on any board', () => {
    const words = allRefs().flatMap((r) => [anchorOf(r).truth, anchorOf(r).lure ?? '']).filter(Boolean);
    const scan = () => {
      const text = [docketLines()!, ...Object.keys(makeCorpus()).map((i) => docketLines(i) ?? [])].flat().join('\n').toLowerCase();
      for (const w of words) expect(text, w).not.toContain(w.toLowerCase());
    };
    scan();
    for (const ref of allRefs()) insert(ref, anchorOf(ref).truth, 'amber');
    scan();
  });

  it('refuses a record that is not a mounted consignment record', () => {
    expect(docketLines('REF-99')).toBeNull();
    session.day = 0;
    expect(docketLines('SCP-41B-001')).toBeNull();
  });
});

describe('citation slips — the commit paperwork', () => {
  it('files the source record and the day with an AMBER commit — never the span', () => {
    session.day = 2;
    commitWithCitations(F1, 'alpha', [ALPHA_SPAN, { item: 'SCP-41B-003', text: 'no such word here' }]);
    expect(overlay[F1].citedIn).toEqual(['SCP-41B-002']); // only the record that grounded it
    expect(JSON.stringify(snapshot().overlay)).not.toContain('the holding'); // the chosen span is not kept
    expect(overlay[F1].day).toBe(2);
    const slip = slipLines(F1, null)!.join('\n');
    expect(slip).toContain('CITATION SLIP — SCP-41B-001#a1');
    expect(slip).toContain('「alpha」');
    expect(slip).toContain('DAY 2 · CITED COMMIT');
    expect(slip).toContain('SOURCE .... SCP-41B-002');
    expect(slip).not.toContain('the holding');
  });

  it('resolves a bare field id against the open record, and a record to all its slips', () => {
    commitWithCitations(F1, 'alpha', [ALPHA_SPAN]);
    expect(slipLines('a1', 'SCP-41B-001')![0]).toContain(F1);
    expect(slipLines('#A1', 'SCP-41B-001')![0]).toContain(F1);
    expect(slipLines('scp-41b-001', null)![0]).toContain(F1);
    expect(slipLines('SCP-41B-002', null)![0]).toContain('no reconstructions on file');
    expect(slipLines('nonsense', null)).toBeNull();
  });

  it('a propagated field is an annex; a Quippy fill has no citation and no source line', () => {
    commitWithCitations(F1, 'alpha', [ALPHA_SPAN]);
    expect(slipLines('SCP-41B-003#a1', null)!.join('\n')).toContain(`ANNEX OF ${F1}`);
    insert(F2, 'beta', 'quippy');
    const q = slipLines(F2, null)!.join('\n');
    expect(q).toContain('NO CITATION ON FILE');
    expect(q).not.toContain('SOURCE');
    expect(overlay[F2].citedIn).toBeUndefined();
  });

  it('prints nothing for a field with nothing on file — least of all its word', () => {
    const text = slipLines(F1, null)!.join('\n');
    expect(text).toContain('no reconstruction on file');
    expect(text).not.toContain('alpha');
  });

  it('the manifest lists every scheduled field on file, and never the self-file', () => {
    commitWithCitations(F1, 'alpha', [ALPHA_SPAN]);
    insert('SCP-41B-000#a1', 'self-secret', 'quippy');
    const m = manifestLines();
    expect(m.some((l) => l.startsWith(`${F1} · 「alpha」 · DAY 1 · SCP-41B-002`))).toBe(true);
    expect(m.some((l) => l.startsWith('SCP-41B-003#a1') && l.includes('ANNEX OF'))).toBe(true);
    expect(m.some((l) => l.startsWith('SCP-41B-000'))).toBe(false);
  });
});

describe('visible notes — same doomed scratchpad, shown where it was written', () => {
  it('lists each note beside its record', () => {
    addNote('check the shelf', 'SCP-41B-001');
    addNote('loose thought');
    const lines = notesLines();
    expect(lines[0]).toContain('2 line(s), destroyed at 16:00');
    expect(lines[1]).toMatch(/1\. SCP-41B-001\s+check the shelf/);
    expect(lines[2]).toMatch(/2\. —\s+loose thought/);
    expect(notesOn('SCP-41B-001')).toEqual(['check the shelf']);
  });

  it('the marks go at 16:00 with the notes', () => {
    addNote('check the shelf', 'SCP-41B-001');
    endShift();
    expect(notesOn('SCP-41B-001')).toEqual([]);
    expect(session.noteAt).toEqual([]);
    expect(notesLines()[0]).toContain('empty');
  });
});

describe('the morning report', () => {
  it('states what the cancellation took and what the ledger kept', () => {
    commitWithCitations(F1, 'alpha', [ALPHA_SPAN]);
    addNote('one');
    addNote('two');
    workspace.citations.push(ALPHA_SPAN);
    endShift();
    expect(morning.report).toMatchObject({ day: 2, notesDestroyed: 2, stakesCleared: 1, onFile: 2 });
    expect(terminal.lines.some((l) => l.text.includes('WORKSPACE ERASURE'))).toBe(true);
  });

  it('no morning follows the last transmittal', () => {
    for (const ref of allRefs()) {
      if (!ref.startsWith('SCP-41B-000')) insert(ref, anchorOf(ref).truth, 'amber');
    }
    endShift();
    expect(morning.report).toBeNull();
  });
});

describe('runEnded — what must go still behind an ending', () => {
  it('is false in play, true on a breach, true after the last transmittal', () => {
    expect(runEnded()).toBe(false);
    for (const ref of allRefs()) insert(ref, anchorOf(ref).lure ?? 'wrong', 'quippy'); // drive exposure over the line
    expect(breaches.size).toBeGreaterThan(0);
    expect(runEnded()).toBe(true);
    fresh();
    for (const ref of allRefs()) {
      if (!ref.startsWith('SCP-41B-000')) insert(ref, anchorOf(ref).truth, 'amber');
    }
    expect(runEnded()).toBe(false); // complete is not ended until the shift closes
    endShift();
    expect(runEnded()).toBe(true);
  });
});
