// The OS readouts (v3 Phase 3, story S4) — `ls` / `status` / `log` (the ledger) /
// `verify` as PURE line-builders over (corpus, overlay, exposure, breaches, session).
// The terminal prints these verbatim; nothing here owns state, mutates, or persists
// (CLAUDE.md invariant 7 — a derived readout persists nothing; decision P3-6's ground
// rule). The honesty contract (invariant 3): every readout REPORTS board state already
// earned on screen; it never prints a truth word for an unsolved slot and never
// volunteers a candidate. Register: AMBER's clinical 80s QA voice (spec_game.md §5.1) —
// and AMBER has no record of Quippy, so no line here may reference it. A Quippy-routed
// entry surfaces only as missing paperwork (`NO CITATION ON FILE`), which IS the
// designed tell (P3-6): the absence says it diegetically.

import {
  corpus,
  overlay,
  exposure,
  breaches,
  BREACH_THRESHOLD,
  allRefs,
  makeRef,
  resolveSlot,
  dayOf,
  collectionOf,
  classLabel,
  visibleAnchorIds,
  anchorOf,
} from './game.svelte.ts';
import { session } from './session.svelte.ts';
import type { ScpFile, OverlayEntry } from './corpus.ts';

// ── Shared derivations ──────────────────────────────────────────────────────

/**
 * Per-record field census via the display ladder (resolveSlot), so the readouts count
 * exactly what the pane shows. Vocabulary (P3-5): `restored` = reading a value that
 * does not contradict truth (inserted or propagated — under the engine's insert() a
 * non-contradiction value IS the truth word); `outstanding` = still redacted; `struck`
 * = truth-contradiction (a wrong fill sitting in the slot, to be re-derived).
 */
interface FieldCensus {
  total: number;
  restored: number;
  outstanding: number;
  struck: number;
}

function fieldCensus(file: ScpFile): FieldCensus {
  const c: FieldCensus = { total: 0, restored: 0, outstanding: 0, struck: 0 };
  for (const a of file.anchors) {
    c.total++;
    const s = resolveSlot(makeRef(file.item, a.id)).state;
    if (s === 'redacted') c.outstanding++;
    else if (s === 'truth-contradiction') c.struck++;
    else c.restored++;
  }
  return c;
}

/**
 * Does every field of this record currently read its truth? The transmittal-eligibility
 * test, compared internally the way boardState does (overlay value === anchor truth) —
 * the comparison never leaves this function; only the COUNT is printed. For engine-
 * produced overlays this coincides with "every field restored" (a wrong value is always
 * contradiction-flagged), so `status` eligibility and `verify` clearance agree by
 * construction — the two readouts must not tell different stories about readiness.
 */
function readsTruth(file: ScpFile): boolean {
  return file.anchors.every((a) => overlay[makeRef(file.item, a.id)]?.value === a.truth);
}

/** Inbound records whose 4 AM has arrived — the desk, in stable corpus order. */
function mountedInbound(): ScpFile[] {
  return Object.values(corpus).filter((f) => collectionOf(f) === 'inbound' && dayOf(f) <= session.day);
}

// ── ls — the mount listing ──────────────────────────────────────────────────
// A SHELF section (local reference volumes — zero anchors by construction, so no
// field counts) and one CONSIGNMENT section per mounted day, ascending. The
// object_class prints VERBATIM: a class-word puzzle authors the header as "withheld"
// (CLAUDE.md schema rule), and substituting anything here would leak or lie. The
// one exception is classLabel's: a record that names its class_anchor prints what
// that field READS once it reads anything — the word is on the page by then.

/**
 * `ls` — list the holdings. `filter` narrows to one section: 'shelf' (the local
 * reference volumes) or 'batch' (the mounted consignments). Omitted ⇒ both.
 */
export function lsLines(filter?: 'batch' | 'shelf'): string[] {
  const lines: string[] = [];
  const files = Object.values(corpus);

  if (filter !== 'batch') {
    const shelf = files.filter((f) => collectionOf(f) === 'local');
    lines.push(`SHELF — ${shelf.length} reference volume(s)`);
    for (const f of shelf) lines.push(`  ${f.item} · ${f.object_class}`);
  }

  if (filter !== 'shelf') {
    const mounted = mountedInbound();
    const days = [...new Set(mounted.map(dayOf))].sort((a, b) => a - b);
    if (days.length === 0) {
      lines.push('CONSIGNMENT — no holdings mounted');
    }
    for (const d of days) {
      const recs = mounted.filter((f) => dayOf(f) === d);
      lines.push(`CONSIGNMENT — DAY ${d} — ${recs.length} record(s)`);
      for (const f of recs) {
        const c = fieldCensus(f);
        lines.push(`  ${f.item} · ${classLabel(f)} · ${c.restored}/${c.total} fields restored`);
      }
    }
  }

  return lines;
}

// ── status — the day's state (P3-5) ─────────────────────────────────────────
// No wall clock — the shift is event-based (`end` turns it over), so the header is
// the DAY alone. Exposure renders as a diegetic IRREGULARITY INDEX: AMBER measures
// irregularity in its own records; it does not know the cause (it has no record of
// the cause). The bands reuse the visual-corruption thresholds the chrome already
// shows (AmberTerminal's corruptBand), so the number and the rot always agree.
// NOT a new resource (invariant 1) — the index IS exposure, skinned.

function irregularityBand(): 'NOMINAL' | 'MINOR' | 'ELEVATED' | 'SEVERE' {
  if (exposure.value === 0) return 'NOMINAL';
  const ratio = exposure.value / BREACH_THRESHOLD;
  if (ratio < 0.3) return 'MINOR';
  if (ratio < 0.7) return 'ELEVATED';
  return 'SEVERE';
}

/**
 * `status` — day, mount census, field census, transmittal-eligible count, and the
 * irregularity index. The field census covers EVERY mounted inbound record (the
 * self-file included — it is a record on the desk and AMBER reports it honestly);
 * the transmittal-eligible count excludes the self-file, matching `verify`'s QC
 * exclusion (P3-7: QC must not demand a record the win doesn't count). Eligibility
 * is compared internally (readsTruth) — no truth word is ever printed.
 */
export function statusLines(): string[] {
  const records = mountedInbound();
  let restored = 0;
  let outstanding = 0;
  let struck = 0;
  for (const f of records) {
    const c = fieldCensus(f);
    restored += c.restored;
    outstanding += c.outstanding;
    struck += c.struck;
  }
  const scheduled = records.filter((f) => !f.entity_self);
  const eligible = scheduled.filter(readsTruth).length;

  const lines = [
    `STATUS — DAY ${session.day}`,
    `CONSIGNMENT — ${records.length} record(s) mounted`,
    `FIELDS — ${restored} restored · ${outstanding} outstanding · ${struck} struck`,
    `TRANSMITTAL — ${eligible} of ${scheduled.length} record(s) eligible`,
    `IRREGULARITY INDEX — ${exposure.value.toFixed(1)} · ${irregularityBand()}`,
  ];
  if (breaches.size > 0) lines.push('CONTAINMENT BREACH IN EFFECT');
  return lines;
}

// ── log — the provenance ledger (P3-6) ──────────────────────────────────────
// Derived ENTIRELY from the live overlay (no stored citation history, no new store —
// invariant 7). One line per live entry in allRefs() order, showing the value the
// pane already displays (printable — it is on screen) and its paperwork:
//   inserted via amber      → CITED COMMIT
//   propagated              → ANNEX OF <caused_by>
//   any via-quippy entry    → NO CITATION ON FILE   (the missing paperwork is the tell;
//                             AMBER has no record of what filled it)
//   contradicts_truth       → DISAGREES WITH RECORD (additionally)
// `via` defaults to the honest side when unset, same as boardState.

/** `log` — the provenance ledger. Empty overlay ⇒ the single no-reconstructions line. */
export function ledgerLines(): string[] {
  const entries = allRefs().filter((ref) => overlay[ref]);
  if (entries.length === 0) return ['PROVENANCE LEDGER — no reconstructions on file'];

  const lines = [`PROVENANCE LEDGER — ${entries.length} reconstruction(s) on file`];
  for (const ref of entries) {
    const o = overlay[ref];
    const parts = [ref, `「${o.value}」`];
    if (o.source === 'propagated') parts.push(`ANNEX OF ${o.caused_by ?? '[UNRECORDED]'}`);
    else if (o.via !== 'quippy') parts.push('CITED COMMIT');
    if (o.via === 'quippy') parts.push('NO CITATION ON FILE');
    if (o.contradicts_truth) parts.push('DISAGREES WITH RECORD');
    lines.push(`  ${parts.join(' · ')}`);
  }
  return lines;
}

// ── verify — transmittal QC (P3-7) ──────────────────────────────────────────
// Read-only QC over the mounted inbound records. The entity_self file is EXCLUDED
// from every total and listed once as NOT SCHEDULED FOR TRANSMITTAL (by its corpus
// designation — never a hardcoded id): QC must not demand the record the win doesn't
// count (you starve it, you don't ship it). Per record: restored/total; each struck
// field flagged for re-derivation; a complete record cleared. Footer: n of m cleared.

/** `verify` — transmittal QC over the mounted consignments. */
export function verifyLines(): string[] {
  const lines = [`TRANSMITTAL QC — DAY ${session.day}`];
  let cleared = 0;
  let scheduled = 0;

  for (const file of mountedInbound()) {
    if (file.entity_self) {
      lines.push(`  ${file.item} · NOT SCHEDULED FOR TRANSMITTAL`);
      continue;
    }
    scheduled++;
    const c = fieldCensus(file);
    const done = c.restored === c.total;
    if (done) cleared++;
    lines.push(`  ${file.item} · ${c.restored}/${c.total} fields restored${done ? ' · CLEARED FOR TRANSMITTAL' : ''}`);
    for (const a of file.anchors) {
      const ref = makeRef(file.item, a.id);
      if (resolveSlot(ref).state === 'truth-contradiction') {
        lines.push(`    ${ref} — DISAGREES WITH RECORD — RE-DERIVE`);
      }
    }
  }

  lines.push(`QC — ${cleared} of ${scheduled} record(s) cleared for transmittal`);
  return lines;
}

// ── docket — the consignment as a worksheet (sprint A) ──────────────────────
// Every mounted record, its fields, and each field's STATE. It prints what the
// header tally and `verify` already count, one row per field, so the operator
// stops carrying the list in their head. The honesty contract holds: a state, never
// a source — nothing here says where a word is grounded, and no word is printed at
// all (the pane and the ledger already show restored values; the docket is the
// to-do list, not the answer sheet). A field inside a sealed section is not on
// screen, so it is not on the docket either — the row count of a withheld section
// is not AMBER's to disclose.

type FieldState = 'OUTSTANDING' | 'RESTORED' | 'RESTORED · NO CITATION ON FILE' | 'STRUCK · RE-DERIVE';

function fieldState(ref: string): FieldState {
  const s = resolveSlot(ref);
  if (s.state === 'redacted') return 'OUTSTANDING';
  if (s.state === 'truth-contradiction') return 'STRUCK · RE-DERIVE';
  return s.via === 'quippy' ? 'RESTORED · NO CITATION ON FILE' : 'RESTORED';
}

function docketRows(file: ScpFile): { ref: string; label: string; state: FieldState }[] {
  const onScreen = file.sealed ? visibleAnchorIds(file) : null;
  return file.anchors
    .filter((a) => !onScreen || onScreen.has(a.id))
    .map((a) => {
      const ref = makeRef(file.item, a.id);
      return { ref, label: `#${a.id} ${a.slot_type}`, state: fieldState(ref) };
    });
}

/** Resolve a designation typed in any case against the mounted inbound records. */
function mountedByName(arg: string): ScpFile | undefined {
  const up = arg.trim().toUpperCase();
  return mountedInbound().find((f) => f.item.toUpperCase() === up);
}

/**
 * `docket` — the worksheet. Bare: every mounted consignment by day; a record with
 * nothing left folds to one line. `docket <record>` prints that record's rows in
 * full. Returns null for a designation that is not a mounted consignment record.
 */
export function docketLines(arg = ''): string[] | null {
  const a = arg.trim();
  if (a) {
    const file = mountedByName(a);
    if (!file) return null;
    const rows = docketRows(file);
    const left = rows.filter((r) => r.state !== 'RESTORED').length;
    const lines = [`DOCKET — ${file.item} — ${rows.length} field(s), ${left} requiring work`];
    for (const r of rows) lines.push(`  ${r.label.padEnd(14, ' ')} ${r.state}`);
    if (file.entity_self) lines.push('  NOT SCHEDULED FOR TRANSMITTAL');
    return lines;
  }

  const mounted = mountedInbound();
  const all = mounted.filter((f) => !f.entity_self).flatMap(docketRows);
  const left = all.filter((r) => r.state !== 'RESTORED').length;
  const lines = [`DOCKET — DAY ${session.day} — ${all.length} scheduled field(s), ${left} requiring work`];
  const days = [...new Set(mounted.map(dayOf))].sort((x, y) => x - y);
  for (const d of days) {
    lines.push(`CONSIGNMENT — DAY ${d}`);
    for (const f of mounted.filter((m) => dayOf(m) === d)) {
      const rows = docketRows(f);
      const open = rows.filter((r) => r.state !== 'RESTORED');
      if (f.entity_self) {
        lines.push(`  ${f.item} · NOT SCHEDULED FOR TRANSMITTAL`);
        continue;
      }
      if (open.length === 0) {
        lines.push(`  ${f.item} · ${rows.length}/${rows.length} · CLEARED`);
        continue;
      }
      lines.push(`  ${f.item} · ${rows.length - open.length}/${rows.length}`);
      for (const r of rows) lines.push(`    ${r.label.padEnd(14, ' ')} ${r.state}`);
    }
  }
  return lines;
}

// ── The citation slip (sprint A) ────────────────────────────────────────────
// `log <field>` prints one ledger entry as a slip: the word, how it was filed, the
// day, and the span(s) that grounded it. Everything on a slip is already on the
// board or in a mounted record: the word is on screen in its field, and a span is
// prose standing in a record the day gate still mounts. The span prints CLIPPED to
// a window around the word — the slip is paperwork for one word, not a second copy
// of the page it came from.

/** At most `max` characters of `text`, centred on its first occurrence of `word`. */
export function clipAround(text: string, word: string, max = 64): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const at = Math.max(0, flat.toLowerCase().indexOf(word.toLowerCase()));
  let start = Math.max(0, at - Math.floor((max - word.length) / 2));
  if (start + max > flat.length) start = flat.length - max;
  const cut = flat.slice(start, start + max);
  return `${start > 0 ? '…' : ''}${cut}${start + max < flat.length ? '…' : ''}`;
}

function filedAs(o: OverlayEntry): string {
  if (o.via === 'quippy') return 'NO CITATION ON FILE';
  if (o.source === 'propagated') return `ANNEX OF ${o.caused_by ?? '[UNRECORDED]'}`;
  return 'CITED COMMIT';
}

function slipFor(ref: string): string[] {
  const o = overlay[ref];
  if (!o) return [`  ${ref} — no reconstruction on file.`];
  const lines = [
    `CITATION SLIP — ${ref} (${anchorOf(ref).slot_type})`,
    `  WORD ...... 「${o.value}」${o.contradicts_truth ? ' · DISAGREES WITH RECORD' : ''}`,
    `  FILED ..... ${o.day ? `DAY ${o.day} · ` : ''}${filedAs(o)}`,
  ];
  if (o.via !== 'quippy' && o.source === 'inserted') {
    const cited = o.cited ?? [];
    if (cited.length === 0) lines.push('  SOURCE .... span not retained');
    for (const c of cited) lines.push(`  SOURCE .... ${c.item} 「${clipAround(c.text, o.value)}」`);
  }
  return lines;
}

/**
 * `log <field|record>` — the slip(s). `arg` is a full field reference
 * (`SCP-41B-101#a1`), a bare field id resolved against the open record (`a1`, `#a1`),
 * or a record designation (every entry on file for it). Null when it names nothing.
 */
export function slipLines(arg: string, activeFile: string | null): string[] | null {
  const a = arg.trim();
  const refs = allRefs();
  const up = a.toUpperCase();
  let hit = refs.filter((r) => r.toUpperCase() === up);
  if (hit.length === 0 && activeFile && /^#?[\w-]+$/.test(a)) {
    const local = makeRef(activeFile, a.replace(/^#/, '')).toUpperCase();
    hit = refs.filter((r) => r.toUpperCase() === local);
  }
  if (hit.length === 0) {
    hit = refs.filter((r) => r.slice(0, r.indexOf('#')).toUpperCase() === up && overlay[r]);
    const file = Object.values(corpus).find((f) => f.item.toUpperCase() === up);
    if (!file || dayOf(file) > session.day) return null;
    if (hit.length === 0) return [`PROVENANCE LEDGER — ${file.item} — no reconstructions on file`];
  }
  return hit.flatMap(slipFor);
}

/**
 * The transmittal manifest — every scheduled field's slip on one line, in corpus
 * order. Printed by the true ending: the run read back as the record of what the
 * operator did. Fields with nothing on file are omitted (a manifest lists what went).
 */
export function manifestLines(): string[] {
  const lines: string[] = [];
  for (const file of Object.values(corpus)) {
    if (file.entity_self) continue;
    for (const a of file.anchors) {
      const ref = makeRef(file.item, a.id);
      const o = overlay[ref];
      if (!o) continue;
      const src =
        o.via === 'quippy'
          ? 'NO CITATION ON FILE'
          : o.source === 'propagated'
            ? `ANNEX OF ${o.caused_by ?? '[UNRECORDED]'}`
            : (o.cited ?? []).map((c) => `${c.item} 「${clipAround(c.text, o.value, 44)}」`).join(' + ') || 'CITED COMMIT';
      lines.push(`${ref} · 「${o.value}」 · ${o.day ? `DAY ${o.day} · ` : ''}${src}`);
    }
  }
  return lines;
}

// ── notes — the scratchpad, shown where it was written (sprint A) ───────────

/** `notes` — every scratchpad line beside the record it was written on. */
export function notesLines(): string[] {
  if (session.notes.length === 0) {
    return ['NOTES — empty. `note <text>` adds a line. notes do not survive 16:00.'];
  }
  const lines = [`NOTES — ${session.notes.length} line(s), destroyed at 16:00:`];
  session.notes.forEach((n, i) => {
    lines.push(`  ${i + 1}. ${(session.noteAt[i] ?? '—').padEnd(12, ' ')} ${n}`);
  });
  return lines;
}
