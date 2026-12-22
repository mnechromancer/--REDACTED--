// Save and resume (sprint A). A browser reload must not cost the player a
// three-day run — until now it did: every store was module memory, and the page
// booted to day 1 each time.
//
// What a save IS, against invariant 7 ("never add another in-fiction persistence
// channel"): it is the page surviving a reload, not the station surviving 16:00.
// The save is a faithful copy of the stores as they stand; restoring it puts the
// player back in the SAME shift, with exactly what that shift still held. The
// 16:00 wipe runs on the stores before anything is written, so a save taken on day
// 2 contains no day-1 notes, stakes, log or command history — there is nothing in
// it the wipe was supposed to take. Nothing in the fiction can read the save, and
// no command exposes it.
//
// Storage is localStorage: one small JSON document, written synchronously on every
// change, so the newest state is on disk before a tab can close. Every access is
// guarded — a browser that refuses storage simply plays without a save.
//
// A save outlives a deploy. The corpus may have changed under it, so restore is
// tolerant: entries for fields that no longer exist are dropped, correctness is
// recomputed against today's truth, and exposure/breaches are re-derived from the
// overlay (they were never stored — game.svelte.ts recomputes them by design).

import type { ForgedCitation, OverlayEntry, Via } from './corpus.ts';
import {
  corpus,
  overlay,
  quippyTouched,
  offBoard,
  anchorOf,
  isReachable,
  recomputeExposure,
  evaluateBreaches,
} from './game.svelte.ts';
import { session } from './session.svelte.ts';
import { SHIFT_MIN } from './clock.ts';
import { readMailIds, restoreMailRead } from './mail.svelte.ts';
import {
  ui,
  terminal,
  log,
  clearLog,
  workspace,
  prepare,
  history,
  struggleSnapshot,
  restoreStruggle,
  type LogTone,
} from './ui.svelte.ts';

export const SAVE_KEY = 'site41b.run';
export const SAVE_VERSION = 1;

export interface Snapshot {
  v: number;
  savedAt: number;
  session: {
    day: number;
    minutes?: number;
    read?: string[];
    quippyMet: boolean;
    quippyMetDay: number | null;
    notes: string[];
    noteAt: (string | null)[];
    transmitted: boolean;
    kept?: { day: number; notes: string[]; noteAt: (string | null)[] } | null;
    keptOfferedDay?: number;
    tally?: { refused: Record<string, number>; sentAway: number; firstSentAwayDay: number | null; touchesSeen: number };
  };
  /** exposure from assists that filled no field (game.offBoard) */
  offBoard?: number;
  overlay: Record<string, OverlayEntry>;
  touched: string[];
  mailRead: string[];
  ui: { activeFile: string | null; activeSpan: string | null; workSlot: string | null; showProvenance: boolean };
  workspace: ForgedCitation[];
  prepare: { ref: string | null; selected: number[] };
  log: { text: string; tone: LogTone }[];
  history: string[];
  struggle: { ref: string | null; n: number; spent: boolean; over: string[] };
}

/** The stores as plain data. Reads every field, so an effect calling it tracks them all. */
export function snapshot(): Snapshot {
  const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  return {
    v: SAVE_VERSION,
    savedAt: Date.now(),
    session: {
      day: session.day,
      minutes: session.minutes,
      read: [...session.read],
      quippyMet: session.quippyMet,
      quippyMetDay: session.quippyMetDay,
      notes: [...session.notes],
      noteAt: [...session.noteAt],
      transmitted: session.transmitted,
      kept: session.kept ? plain(session.kept) : null,
      keptOfferedDay: session.keptOfferedDay,
      tally: plain(session.tally),
    },
    offBoard: offBoard.exposure,
    overlay: plain(overlay),
    touched: [...quippyTouched],
    mailRead: readMailIds(),
    ui: {
      activeFile: ui.activeFile,
      activeSpan: ui.activeSpan,
      workSlot: ui.workSlot,
      showProvenance: ui.showProvenance,
    },
    workspace: plain(workspace.citations),
    prepare: { ref: prepare.ref, selected: [...prepare.selected] },
    log: terminal.lines.map((l) => ({ text: l.text, tone: l.tone })),
    history: [...history.lines],
    struggle: struggleSnapshot(),
  };
}

function refExists(ref: unknown): ref is string {
  if (typeof ref !== 'string') return false;
  try {
    anchorOf(ref);
    return true;
  } catch {
    return false;
  }
}

const TONES: readonly LogTone[] = ['system', 'ok', 'reject', 'echo'];

function citation(c: unknown): ForgedCitation | null {
  const x = c as Partial<ForgedCitation> | null;
  if (!x || typeof x.item !== 'string' || typeof x.text !== 'string' || !corpus[x.item]) return null;
  const out: ForgedCitation = { item: x.item, text: x.text };
  if (x.used === true) out.used = true;
  if (x.loose === true) out.loose = true;
  return out;
}

/**
 * Put a snapshot back into the stores. Call AFTER loadCorpus and the fresh-run
 * resets. Returns false (and leaves the fresh run standing) when the snapshot is
 * not a save this build can read. Tolerant of a corpus that changed under it.
 */
export function restore(s: Snapshot): boolean {
  if (!s || s.v !== SAVE_VERSION || !s.session || typeof s.session.day !== 'number') return false;
  const day = Math.floor(s.session.day);
  if (!(day >= 1)) return false;

  session.day = day;
  // A save from before the clock resumes at 0400 of its day.
  const min = s.session.minutes;
  session.minutes = typeof min === 'number' && min > 0 ? Math.min(Math.floor(min), SHIFT_MIN) : 0;
  session.read = (s.session.read ?? []).filter((x) => typeof x === 'string' && !!corpus[x]);
  session.quippyMet = !!s.session.quippyMet;
  session.quippyMetDay = typeof s.session.quippyMetDay === 'number' ? s.session.quippyMetDay : null;
  session.transmitted = !!s.session.transmitted;
  session.notes = [];
  session.noteAt = [];
  (s.session.notes ?? []).forEach((n, i) => {
    if (typeof n !== 'string') return;
    session.notes.push(n);
    const at = s.session.noteAt?.[i];
    session.noteAt.push(typeof at === 'string' && corpus[at] ? at : null);
  });

  // The overlay: only fields that still exist; correctness judged against today's
  // truth, never trusted from the file.
  for (const k of Object.keys(overlay)) delete overlay[k];
  for (const [ref, e] of Object.entries(s.overlay ?? {})) {
    if (!refExists(ref) || !e || typeof e.value !== 'string') continue;
    const via: Via = e.via === 'quippy' ? 'quippy' : 'amber';
    const wrong = e.value !== anchorOf(ref).truth;
    if (wrong && via === 'amber') continue; // an AMBER entry can only ever hold the truth
    const citedIn = Array.isArray(e.citedIn) ? e.citedIn.filter((x): x is string => typeof x === 'string' && !!corpus[x]) : undefined;
    overlay[ref] = {
      anchor_ref: ref,
      value: e.value,
      source: e.source === 'propagated' ? 'propagated' : 'inserted',
      via,
      ...(e.source === 'propagated' && refExists(e.caused_by) ? { caused_by: e.caused_by } : {}),
      ...(wrong ? { contradicts_truth: true } : {}),
      ...(citedIn && via === 'amber' ? { citedIn } : {}),
      ...(typeof e.day === 'number' ? { day: e.day } : {}),
    };
  }
  // Taint is permanent and is its own record: a ref that left the corpus still
  // counts — the help happened. (Kept verbatim; endState reads only the size.)
  quippyTouched.clear();
  for (const r of s.touched ?? []) if (typeof r === 'string') quippyTouched.add(r);
  offBoard.exposure = typeof s.offBoard === 'number' && s.offBoard > 0 ? s.offBoard : 0;
  const k = s.session.kept;
  session.kept =
    k && typeof k.day === 'number' && Array.isArray(k.notes)
      ? {
          day: k.day,
          notes: k.notes.filter((n): n is string => typeof n === 'string'),
          noteAt: k.notes.map((_, i) => (typeof k.noteAt?.[i] === 'string' && corpus[k.noteAt[i] as string] ? k.noteAt[i] : null)),
        }
      : null;
  session.keptOfferedDay = typeof s.session.keptOfferedDay === 'number' ? s.session.keptOfferedDay : 0;
  const ty = s.session.tally;
  const refused: Record<string, number> = {};
  if (ty && typeof ty.refused === 'object' && ty.refused) {
    for (const [r, n] of Object.entries(ty.refused)) if (typeof n === 'number' && n > 0) refused[r] = n;
  }
  session.tally = {
    refused,
    sentAway: typeof ty?.sentAway === 'number' ? ty.sentAway : 0,
    firstSentAwayDay: typeof ty?.firstSentAwayDay === 'number' ? ty.firstSentAwayDay : null,
    touchesSeen: typeof ty?.touchesSeen === 'number' ? ty.touchesSeen : quippyTouched.size,
  };
  recomputeExposure();
  evaluateBreaches();

  restoreMailRead((s.mailRead ?? []).filter((x): x is string => typeof x === 'string'));

  workspace.citations = (s.workspace ?? []).map(citation).filter((c): c is ForgedCitation => !!c);
  const dropped = workspace.citations.length !== (s.workspace ?? []).length;
  prepare.ref = !dropped && refExists(s.prepare?.ref) ? s.prepare.ref : null;
  prepare.selected = prepare.ref
    ? (s.prepare.selected ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < workspace.citations.length)
    : [];

  const file = s.ui?.activeFile;
  ui.mode = 'amber'; // the overlay is never restored open — it comes when it comes
  ui.activeFile = typeof file === 'string' && isReachable(file) ? file : null;
  ui.activeSpan = ui.activeFile && refExists(s.ui?.activeSpan) ? s.ui.activeSpan : null;
  ui.workSlot = refExists(s.ui?.workSlot) ? s.ui.workSlot : null;
  ui.showProvenance = s.ui?.showProvenance !== false;

  clearLog();
  for (const l of s.log ?? []) {
    if (l && typeof l.text === 'string') log(l.text, TONES.includes(l.tone) ? l.tone : 'system');
  }
  history.lines = (s.history ?? []).filter((x): x is string => typeof x === 'string');
  const st = s.struggle;
  restoreStruggle({
    ref: refExists(st?.ref) ? st.ref : null,
    n: typeof st?.n === 'number' ? st.n : 0,
    spent: !!st?.spent,
    over: (st?.over ?? []).filter(refExists),
  });
  return true;
}

// ── Storage ─────────────────────────────────────────────────────────────────

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage denied (private mode, a locked-down frame)
  }
}

/** The save on this machine, or null (none, unreadable, or another version). */
export function readSave(store: Store | null = defaultStore()): Snapshot | null {
  try {
    const raw = store?.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Snapshot;
    return s && s.v === SAVE_VERSION && s.session && typeof s.session.day === 'number' ? s : null;
  } catch {
    return null;
  }
}

/** Write the current stores. Silent on failure — the game plays on without a save. */
export function writeSave(store: Store | null = defaultStore()): void {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(snapshot()));
  } catch {
    /* quota or denial: nothing to do that would help the player */
  }
}

/** Erase the save (a new run). */
export function clearSave(store: Store | null = defaultStore()): void {
  try {
    store?.removeItem(SAVE_KEY);
  } catch {
    /* as above */
  }
}

/**
 * Set by App when a run was restored on this page load. The terminal reads it once
 * to print a restart line in place of the first-mount listing.
 */
export const resume = $state<{ restored: boolean }>({ restored: false });
