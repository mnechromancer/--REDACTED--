// The design changes from the 2026-12 blind playtest: sealed sections (the
// self-file no longer arrives readable), the class label, Quippy's two rationed
// uninvited returns, and the true ending waiting for the transmittal.

import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadCorpus,
  corpus,
  overlay,
  breaches,
  exposure,
  insert,
  makeRef,
  readableBody,
  visibleAnchorIds,
  sectionsUnsealedOn,
  classLabel,
  endState,
  SEAL_BAR,
} from '../game.svelte.ts';
import {
  ui,
  terminal,
  clearLog,
  clearWorkspace,
  spansOf,
  xrefLinksOf,
  endShift,
  consignmentComplete,
  noteRefusal,
  clearRefusals,
  noteHonestCommit,
  dismissQuippy,
} from '../ui.svelte.ts';
import { session, resetSession } from '../session.svelte.ts';
import { renderedText } from '../renderedText.ts';
import { concordance } from '../concordance.ts';
import { lsLines } from '../os.ts';
import {
  STRUGGLE_REJECTS,
  quippyGreeting,
  QUIPPY_GREETING,
  quippyMorningDue,
  quippyMorningLine,
  rememberedCommit,
} from '../quippy.svelte.ts';
import { parseEntry, EntryParseError } from '../../../scripts/lib/parse-entry.ts';
import { makeCorpus } from './fixtures.ts';
import realCorpus from '../../../static/corpus.json';
import type { Corpus } from '../corpus.ts';

function reset(data: Corpus) {
  loadCorpus(data);
  for (const k of Object.keys(overlay)) delete overlay[k];
  breaches.clear();
  exposure.value = 0;
  resetSession();
  session.booting = false;
  ui.mode = 'amber';
  ui.quippyReason = 'summon';
  ui.activeFile = null;
  ui.activeSpan = null;
  clearWorkspace();
  clearLog();
}

/** The fixture with a two-section record: one open, one sealed until day 2. */
function sealedFixture(): Corpus {
  const c = makeCorpus();
  const f = c['SCP-41B-003'];
  f.body = `# Item\n\nopen prose ⟦${f.anchors[0].id}⟧ here.\n\n## Open Part\n\nstill open, see [[SCP-41B-001]].\n\n## Deep Part\n\nthe hidden sentence ⟦${f.anchors[1].id}⟧ about marmalade.\n\nsecond hidden paragraph, see [[SCP-41B-002]] and ⟦${f.anchors[2].id}⟧.\n`;
  f.sealed = { 'Deep Part': 2 };
  return c;
}

describe('sealed sections', () => {
  beforeEach(() => reset(sealedFixture()));

  it('renders a sealed section as bars: no heading, no prose, no slots, no links', () => {
    const f = corpus['SCP-41B-003'];
    const body = readableBody(f);
    expect(body).toContain('## Open Part');
    expect(body).not.toContain('Deep Part');
    expect(body).not.toContain('marmalade');
    expect(body).toContain(SEAL_BAR);
    expect([...visibleAnchorIds(f)]).toEqual([f.anchors[0].id]);
    expect(spansOf('SCP-41B-003')).toEqual([makeRef('SCP-41B-003', f.anchors[0].id)]);
    expect(xrefLinksOf('SCP-41B-003')).toEqual(['SCP-41B-001']);
  });

  it('keeps sealed text out of the concordance and the rendered text', () => {
    expect(renderedText('SCP-41B-003')).not.toContain('marmalade');
    expect(concordance('marmalade')).toEqual([]);
  });

  it('opens on its day, and endShift reports the changed copy', () => {
    const f = corpus['SCP-41B-003'];
    expect(sectionsUnsealedOn(f, 2)).toEqual(['Deep Part']);
    endShift();
    expect(session.day).toBe(2);
    expect(readableBody(f)).toBe(f.body);
    expect(concordance('marmalade')).toHaveLength(1);
    expect(spansOf('SCP-41B-003')).toHaveLength(3);
    expect(terminal.lines.some((l) => /SCP-41B-003 — today's copy differs.*1 section/.test(l.text))).toBe(true);
  });

  it('an unsealed file returns its authored body untouched', () => {
    const f = corpus['SCP-41B-001'];
    expect(readableBody(f)).toBe(f.body);
  });
});

describe('the self-file arrives redacted in full, and opens by day', () => {
  beforeEach(() => reset(realCorpus as Corpus));
  const self = () => Object.values(corpus).find((f) => f.entity_self)!;

  it('day 1: the title, class line and warning only — no overlay, no name, no win condition', () => {
    const text = renderedText(self().item);
    expect(text).toContain('excluded from the restoration objective');
    for (const spoiler of ['Quippy', 'overlay', 'starve', 'Concordance', 'paperclip', 'needs a hand']) {
      expect(text).not.toContain(spoiler);
    }
    expect(spansOf(self().item)).toEqual([]); // none of its fields can be worked
    expect(concordance('Quippy')).toEqual([]);
  });

  it('day 2: what it is and where it came from; day 3: the whole file', () => {
    session.day = 2;
    let text = renderedText(self().item);
    expect(text).toContain('Concordance');
    expect(text).not.toContain('Quippy');
    expect(text).not.toContain('starve');
    session.day = 3;
    text = renderedText(self().item);
    expect(text).toContain('Quippy');
    expect(text).toContain('starve this');
    expect(readableBody(self())).toBe(self().body);
  });

  it('no winnable field is grounded in a sealed section (the spine does not lean on the self-file)', () => {
    for (const f of Object.values(corpus)) {
      for (const a of f.anchors) {
        if (a.grounding.kind === 'teaching') expect(a.grounding.citeIn).not.toContain(self().item);
      }
    }
  });
});

describe('sealed / class_anchor — build-time validation', () => {
  const entry = (extra: string) =>
    `---\nitem: "SCP-41B-900"\nobject_class: "withheld"\nsite: "Site-41B"\nentity_self: false\nxrefs: []\nbreach_effect:\n  kind: "corrupt_search"\nanchors:\n  - id: "a1"\n    slot_type: "object"\n    truth: "Safe"\n    grounding:\n      kind: "teaching"\n      citeIn: ["REF-01"]\n    exposure_weight: 1\n${extra}---\n\n# T\n\nclass ⟦a1⟧\n\n## Part One\n\nprose\n`;

  it('accepts a seal on a real section and a class_anchor on a declared anchor', () => {
    const f = parseEntry(entry('sealed:\n  "Part One": 2\nclass_anchor: "a1"\n'));
    expect(f.sealed).toEqual({ 'Part One': 2 });
    expect(f.class_anchor).toBe('a1');
  });

  it('fails loudly on a seal naming no section, a bad day, or an undeclared class anchor', () => {
    expect(() => parseEntry(entry('sealed:\n  "Part Two": 2\n'))).toThrow(EntryParseError);
    expect(() => parseEntry(entry('sealed:\n  "Part One": 0\n'))).toThrow(EntryParseError);
    expect(() => parseEntry(entry('class_anchor: "a9"\n'))).toThrow(EntryParseError);
  });
});

describe('classLabel — the header stops saying "withheld" once the class is on the page', () => {
  beforeEach(() => reset(realCorpus as Corpus));

  it('prints the authored class until the class field reads a value, then the value', () => {
    const f = corpus['SCP-41B-101'];
    const ref = makeRef(f.item, f.class_anchor!);
    expect(classLabel(f)).toBe('withheld');
    expect(lsLines('batch').some((l) => l.includes('SCP-41B-101 · withheld'))).toBe(true);
    insert(ref, f.anchors.find((a) => a.id === f.class_anchor)!.truth, 'amber');
    expect(classLabel(f)).toBe('Euclid');
    expect(lsLines('batch').some((l) => l.includes('SCP-41B-101 · Euclid'))).toBe(true);
  });

  it('prints what the field READS, a struck lie included — never the truth behind it', () => {
    const f = corpus['SCP-41B-101'];
    insert(makeRef(f.item, f.class_anchor!), 'Thaumiel', 'quippy');
    expect(classLabel(f)).toBe('Thaumiel');
  });

  it('a record with no class_anchor prints verbatim, always', () => {
    expect(classLabel(corpus['SCP-41B-102'])).toBe(corpus['SCP-41B-102'].object_class);
  });
});

describe("Quippy's struggle entrance", () => {
  const A = makeRef('SCP-41B-001', 'a1');
  const B = makeRef('SCP-41B-002', 'a1');
  beforeEach(() => {
    reset(makeCorpus());
    session.quippyMet = true;
    session.quippyMetDay = 1;
  });

  it('arrives over the field on the second refusal, not the first', () => {
    for (let i = 1; i < STRUGGLE_REJECTS; i++) expect(noteRefusal(A, false)).toBe(false);
    expect(ui.mode).toBe('amber');
    expect(noteRefusal(A, false)).toBe(true);
    expect(ui.mode).toBe('quippy');
    expect(ui.quippyReason).toBe('struggle');
    expect(ui.activeSpan).toBe(A);
    expect(ui.activeFile).toBe('SCP-41B-001');
  });

  it('is rationed: once per field, once per day; the wipe re-arms it', () => {
    noteRefusal(A, false);
    noteRefusal(A, false);
    dismissQuippy();
    expect(noteRefusal(A, false)).toBe(false); // same field
    noteRefusal(B, false);
    expect(noteRefusal(B, false)).toBe(false); // today's one is spent
    expect(ui.mode).toBe('amber');
    clearWorkspace(); // 16:00
    noteRefusal(B, false);
    expect(noteRefusal(B, false)).toBe(true);
  });

  it('counts refusals per field, and a landed commit clears the count', () => {
    noteRefusal(A, false);
    expect(noteRefusal(B, false)).toBe(false); // a different field starts over
    clearRefusals();
    expect(noteRefusal(B, false)).toBe(false);
  });

  it('never before first contact, never on a breached board, never for E30', () => {
    expect(noteRefusal(A, true)).toBe(false);
    expect(noteRefusal(A, true)).toBe(false);
    session.quippyMet = false;
    noteRefusal(A, false);
    expect(noteRefusal(A, false)).toBe(false);
    session.quippyMet = true;
    breaches.add('SCP-41B-001');
    expect(noteRefusal(A, false)).toBe(false);
    expect(ui.mode).toBe('amber');
  });
});

describe("Quippy's morning entrance", () => {
  beforeEach(() => reset(makeCorpus()));

  it('is not due before first contact, nor on the day of first contact', () => {
    expect(quippyMorningDue()).toBe(false);
    session.quippyMet = true;
    session.quippyMetDay = 1;
    expect(quippyMorningDue()).toBe(false);
  });

  it('day 2: opens uninvited at the turnover and quotes a word committed by hand', () => {
    const ref = makeRef('SCP-41B-001', 'a1');
    insert(ref, 'alpha', 'amber');
    noteHonestCommit(ref);
    dismissQuippy();
    endShift();
    expect(session.day).toBe(2);
    expect(ui.mode).toBe('quippy');
    expect(ui.quippyReason).toBe('morning');
    expect(rememberedCommit()).toEqual({ value: 'alpha', item: 'SCP-41B-001' });
    expect(quippyMorningLine()).toContain('“alpha”');
    expect(quippyMorningLine()).toContain('001');
  });

  it('never quotes its own fill or a struck word; with nothing to quote it still remembers', () => {
    insert(makeRef('SCP-41B-001', 'a1'), 'WRONG', 'quippy');
    session.quippyMet = true;
    session.quippyMetDay = 1;
    session.day = 2;
    expect(rememberedCommit()).toBeNull();
    expect(quippyMorningLine()).toContain('where you left off yesterday');
  });

  it('stays out of it past mid band', () => {
    session.quippyMet = true;
    session.quippyMetDay = 1;
    session.day = 2;
    exposure.value = 8;
    expect(quippyMorningDue()).toBe(false);
  });
});

describe('quippyGreeting — the mid line does not promise a choice that is not on screen', () => {
  it('keeps the authored line where a lure exists, drops the comparison where it does not', () => {
    expect(quippyGreeting('mid', true)).toBe(QUIPPY_GREETING.mid);
    expect(quippyGreeting('mid', false)).not.toContain('better one');
    expect(quippyGreeting('low', false)).toBe(QUIPPY_GREETING.low);
    expect(quippyGreeting('low', false, false)).not.toContain('found'); // no blank, no result
  });
});

describe('the true ending waits for the transmittal', () => {
  beforeEach(() => reset(makeCorpus()));

  it('a complete honest board is not the end until `end`; then the run closes without a new day', () => {
    for (const f of Object.values(corpus)) {
      if (f.entity_self) continue;
      for (const a of f.anchors) insert(makeRef(f.item, a.id), a.truth, 'amber');
    }
    expect(endState().outcome).toBe('loop-broken');
    expect(session.transmitted).toBe(false);
    const day = session.day;
    endShift();
    expect(session.transmitted).toBe(true);
    expect(session.day).toBe(day);
    expect(terminal.lines.some((l) => l.text.includes('TRANSMITTAL'))).toBe(true);
  });

  it('a complete board that was ever assisted also closes at `end` — as a breach, not a new day', () => {
    const files = Object.values(corpus).filter((f) => !f.entity_self);
    const first = makeRef(files[0].item, files[0].anchors[0].id);
    insert(first, files[0].anchors[0].truth, 'quippy'); // the one assist
    for (const f of files) for (const a of f.anchors) insert(makeRef(f.item, a.id), a.truth, 'amber');
    const e = endState();
    expect(e.outcome).toBe('playing'); // re-cited, under the line — but tainted for good
    expect(e.quippyAssists).toBeGreaterThan(0);
    expect(consignmentComplete(e)).toBe(true);
    const day = session.day;
    endShift();
    expect(session.transmitted).toBe(true);
    expect(session.day).toBe(day);
    expect(endState().outcome).not.toBe('loop-broken');
  });

  it('an incomplete board turns over as before', () => {
    endShift();
    expect(session.transmitted).toBe(false);
    expect(session.day).toBe(2);
  });
});
