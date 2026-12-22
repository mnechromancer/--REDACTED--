// The AMBER/Quippy interface state — the net-new presentation/traversal layer the
// re-frame introduces (technical_document.md §7.1–7.4; handoff_amber_build.md
// Step 4). Two modes the player switches between: AMBER (the honest, keyboard-
// driven CLI; the resting state) and Quippy (the refusable GUI overlay summoned
// over it). This module owns mode, file/span traversal, the terminal log, and the
// in-flight AMBER citation commit — none of it touches truth/overlay (that is
// game.svelte.ts); it only decides what the terminal shows and where the cursor is.

import {
  corpus,
  allRefs,
  splitRef,
  makeRef,
  resolveSlot,
  isReachable,
  dayOf,
  readableBody,
  visibleAnchorIds,
  sectionsUnsealedOn,
  endState,
  isUngroundable,
  collectionOf,
  corroborates,
  type EndState,
} from './game.svelte.ts';
import type { ForgedCitation } from './corpus.ts';
import { parseBody } from './parseBody.ts';
import { session, advanceDay } from './session.svelte.ts';
import { breaches, offBoardTouch, quippyTouched } from './game.svelte.ts';
import { STRUGGLE_REJECTS, quippyMorningDue } from './quippy.svelte.ts';
import { QUIPPY_DIGESTS } from './quippyDigests.ts';
import { mailArrivingOn } from './mail.svelte.ts';
import { SHIFT_MIN, LAST_HOUR_MIN, clockTime, readingMin, shiftOver, wasRead } from './clock.ts';

export type InterfaceMode = 'amber' | 'quippy';

// AMBER is the default and the resting state. Quippy is summoned and dismissed;
// the player can complete the entire game without ever entering 'quippy' (the
// win). Refusal is always one keystroke away — never trap the player in Quippy.
export const ui = $state<{
  mode: InterfaceMode;
  /**
   * Why Quippy is currently up: 'first-contact' for its one uninvited entrance
   * (§3.3 — drives the one-time introduction line), 'summon' for every later
   * player-initiated open. Self-clearing: the next summon overwrites it.
   * 'struggle' and 'morning' are its two rationed later entrances (2026-12 —
   * quippy.svelte.ts "The uninvited returns"): over a field AMBER has refused
   * twice, and first thing on a new day.
   */
  quippyReason: 'first-contact' | 'summon' | 'struggle' | 'morning' | 'notes';
  /** the file currently open in the terminal pane (item id), or null before any open */
  activeFile: string | null;
  /** the anchor_ref of the redacted span the cursor is on, or null */
  activeSpan: string | null;
  /**
   * The WORK SLOT — the field being restored, held across navigation (Phase 2
   * playtest fix). `activeSpan` is the cursor in the CURRENT file and nulls when
   * the player opens a file with no redactions — which is exactly what happens on
   * the intended verb (leave the blank in the batch, go read the shelf, select the
   * evidence). The work slot keeps the last field the cursor sat on, so forging and
   * committing target it wherever the player is reading. Work-product: wiped at
   * 4 PM and on a fresh run.
   */
  workSlot: string | null;
  /**
   * Provenance-visibility toggle (the §7.4 fifth distinction / design §8 dial):
   * when on, a Quippy-routed slot shows its violet tell so the player can see
   * reliance accumulate per file. A legibility aid for the no-Quippy goal; some
   * players may prefer it off. Default on.
   */
  showProvenance: boolean;
}>({ mode: 'amber', quippyReason: 'summon', activeFile: null, activeSpan: null, workSlot: null, showProvenance: true });

/**
 * Move the cursor to a span AND take it as the work slot. Every deliberate landing
 * on a field routes through here (open/step/next/click); passages that merely
 * CLEAR the cursor (opening a shelf file) leave the work slot standing.
 */
export function focusSpan(ref: string | null): void {
  ui.activeSpan = ref;
  if (ref) ui.workSlot = ref;
}

/**
 * The field a forge/commit targets: the cursor when it is on a span, else the held
 * work slot. This is what lets the player read the shelf while their blank stays
 * the thing they are citing onto.
 */
export function forgeTarget(): string | null {
  return ui.activeSpan ?? ui.workSlot;
}

// ── Terminal log ─────────────────────────────────────────────────────────
// AMBER's terse status register (design doc §5a): command echoes, accept/reject
// lines, system notices. Disjoint from Quippy's voice; this is the cold OS.

export type LogTone = 'system' | 'ok' | 'reject' | 'echo';
export interface LogLine {
  id: number;
  text: string;
  tone: LogTone;
}

let nextLogId = 0;
export const terminal = $state<{ lines: LogLine[] }>({ lines: [] });

export function log(text: string, tone: LogTone = 'system'): void {
  terminal.lines.push({ id: nextLogId++, text, tone });
  // cap so a long session can't grow the log unbounded
  if (terminal.lines.length > 200) terminal.lines.splice(0, terminal.lines.length - 200);
}

export function clearLog(): void {
  terminal.lines = [];
}

// ── The shift clock (clock.ts has the rates) ────────────────────────────────

/**
 * Work that takes station time. False, and nothing spent, when the shift is over. Work
 * begun before 1600 always finishes, however long it takes.
 */
export function spend(minutes: number): boolean {
  if (minutes <= 0) return true;
  if (shiftOver()) return false;
  spentFrom ??= session.minutes;
  session.minutes = Math.min(SHIFT_MIN, session.minutes + minutes);
  return true;
}

/** Say what the clock has just passed. Separate from `spend`, so the work reports first. */
let spentFrom: number | null = null;
export function announceClock(): void {
  const from = spentFrom;
  spentFrom = null;
  if (from === null) return;
  const passed = (mark: number) => from < mark && session.minutes >= mark;
  if (passed(SHIFT_MIN)) {
    log('1600 — SHIFT OVER. no further reading, searches or commits today. `end` closes the shift. outstanding fields carry over.', 'reject');
    nudgeQuippy('late');
  } else if (passed(SHIFT_MIN - LAST_HOUR_MIN)) {
    log(`${clockTime()} — the shift closes at 1600. staked citations and prepared fields do not carry over.`, 'system');
  }
}

/** The line AMBER gives for work asked of it after 1600. */
export const AFTER_HOURS = '1600. the shift is over. `end` closes it.';

/** The record is on the desk without the operator having spent time on it. */
export function markRead(item: string): void {
  if (!wasRead(item)) session.read.push(item);
}

// ── Command history ─────────────────────────────────────────────────────────
// Up-arrow recall on the command line (playtest 2026-12: `open SCP-41B-...` was
// retyped dozens of times). WORK-PRODUCT, and it has to be: a recalled line is the
// operator's own words (`xref <word>`, `note ...`), so a history that outlived
// 16:00 would be a notepad the wipe cannot reach — a second persistence channel
// (invariant 7). clearWorkspace takes it with everything else.

/** Most recent last. Capped; consecutive duplicates collapse. */
export const history = $state<{ lines: string[] }>({ lines: [] });
const HISTORY_CAP = 100;

export function pushHistory(line: string): void {
  const t = line.trim();
  if (!t || history.lines[history.lines.length - 1] === t) return;
  history.lines.push(t);
  if (history.lines.length > HISTORY_CAP) history.lines.splice(0, history.lines.length - HISTORY_CAP);
}

// ── The morning report ──────────────────────────────────────────────────────
// What the 04:00 screen prints (App renders it; endShift composes it): the same
// facts the turnover's log lines state, held long enough to be read. Not saved —
// a reload during it lands on the terminal, whose log carries the same lines.

export interface MorningReport {
  day: number;
  /** fields left outstanding yesterday */
  carried: number;
  notesDestroyed: number;
  stakesCleared: number;
  onFile: number;
  mounted: number;
  arrived: number;
  mailWaiting: number;
  recopied: { item: string; sections: number }[];
}
export const morning = $state<{ report: MorningReport | null }>({ report: null });

/** Leave the 04:00 screen for the terminal. */
export function dismissMorning(): void {
  morning.report = null;
}

// ── Selection + the citation workspace ──────────────────────────────────────
// The forged-citation verb (design_note_forged_citations.md): the player reads a
// reachable record, SELECTS the span where the recovered word stands, and forges a
// citation from it. AMBER never surfaces where the word lives — the player finds it.
//
// Forging is TARGET-FREE (playtest fix): citations used to chain to a per-slot
// buffer keyed to the "work slot," which openFile/focusSpan silently re-targeted
// every time the player opened a document containing a redaction. That made
// browsing steal the held field, and made an evidence-first flow — find a good
// phrase, forge it, LATER meet the redaction it grounds — impossible. Now every
// forged citation lands in ONE global workspace (the "pouch"); which field it
// counts toward is decided separately, by `prepare` below.

/**
 * The current text selection inside a reachable file pane: the file it was selected in
 * and the exact selected text (`item: ''` ⇒ nothing selected). FilePane writes this on
 * selectionchange; `forgeCitation` reads it. The link "always draws" — we never judge
 * here; the span is staked as-is and the COMMIT adjudicates (the note's
 * "any span links, commit judges" rule).
 */
export const selection = $state<{ item: string; text: string }>({ item: '', text: '' });

/** Record a pane selection (or clear it when the selected text is empty). */
export function captureSelection(item: string, text: string): void {
  const t = text.trim();
  selection.item = t ? item : '';
  selection.text = t;
}

/** A normalized read of the live selection, or null when nothing is selected. */
export function currentSelection(): ForgedCitation | null {
  if (!selection.item || !selection.text.trim()) return null;
  return { item: selection.item, text: selection.text.trim() };
}

/**
 * The citation workspace: ONE global pouch of forged citations, not a per-slot
 * buffer. A span staked here can ground any field, is not consumed by a successful
 * commit (the same span may corroborate more than one slot), and is never
 * re-targeted by browsing. Cleared only by the 4 PM wipe or a fresh run
 * (`clearWorkspace`). A plain `$state` array — Svelte's proxy makes push/splice on
 * it reactive, same as a SvelteMap's mutators were.
 */
export const workspace = $state<{ citations: ForgedCitation[] }>({ citations: [] });

/**
 * PREPARE — the pinned unredaction-in-progress: which field the player has
 * committed to restoring (`ref`), and which workspace citations they've staked
 * toward it (`selected`, indices into `workspace.citations`). CRITICAL: once set,
 * `ref` is PINNED — nothing in file/span traversal (openFile/focusSpan/stepSpan/
 * nextRedacted) may change or clear it. Only `beginPrepare`, `cancelPrepare`, a
 * successful initiate, or `clearWorkspace` (the wipe/a fresh run) touch it. This is
 * what makes browsing safe mid-unredaction: leave the blank prepared, go read the
 * shelf, forge the evidence — the prepared field never moves out from under you.
 */
export const prepare = $state<{ ref: string | null; selected: number[] }>({ ref: null, selected: [] });

/**
 * The WORD box. `refused` is AMBER's reason for turning down `word`, until the word or
 * its case changes. Shared, because the card (card.ts) and the command line look at it.
 */
export const wordBox = $state<{ word: string; refused: string | null }>({ word: '', refused: null });

/** Hits in the current `xref` listing. The list itself is the terminal's. */
export const xrefList = $state<{ count: number }>({ count: 0 });

/**
 * Begin preparing an unredaction on `ref` — pins it and clears any prior selection. Lines
 * cited since, with nothing prepared, were cited for something: they come ticked. Three of
 * six new players cited first and could not tell why INITIATE stayed off (2026-12-22).
 */
export function beginPrepare(ref: string): void {
  prepare.ref = ref;
  prepare.selected = workspace.citations.flatMap((c, i) => (c.loose ? [i] : []));
  for (const c of workspace.citations) delete c.loose;
  if (prepare.selected.length) focusWord.token++;
  xrefList.count = 0; // an older search was for another field
  if (splitRef(ref).item === ui.activeFile) bringIntoView(ref);
}

/**
 * Can `ref` be prepared? Null when it can, else AMBER's reason. One rule for the panel's
 * button and the typed `prepare`. A field already on a citation has nothing left to
 * prepare; an uncited or struck one does. The self-file's fields no record grounds are
 * refused here — the panel used to say so and offer the button anyway (playtest 2026-12-21).
 */
export function prepareRefusal(ref: string): string | null {
  const s = resolveSlot(ref);
  if ((s.state === 'inserted' || s.state === 'propagated') && s.via !== 'quippy') {
    return 'restored already. citation on file.';
  }
  if (corpus[splitRef(ref).item].entity_self && isUngroundable(ref)) {
    return 'no reachable record grounds this field. not scheduled for transmittal.';
  }
  return null;
}

/** Mark the selected citations `ref` went out on, so the panel can fold them away. */
export function markUsed(ref: string): void {
  for (const c of selectedCitations()) if (corroborates(c, ref)) c.used = true;
}

/** Abandon the in-progress unredaction. The workspace itself is untouched. */
export function cancelPrepare(): void {
  prepare.ref = null;
  prepare.selected = [];
}

/** The workspace citations currently selected toward the prepared field (empty if not preparing). */
export function selectedCitations(): ForgedCitation[] {
  return prepare.selected.map((i) => workspace.citations[i]).filter((c): c is ForgedCitation => !!c);
}

/** Toggle whether workspace citation `index` counts toward the prepared field. No-op if not preparing. */
export function toggleSelected(index: number): void {
  if (!prepare.ref) return;
  if (wordBox.refused !== 'wrong-word') wordBox.refused = null; // a different case for the same word
  const at = prepare.selected.indexOf(index);
  if (at === -1) prepare.selected.push(index);
  else prepare.selected.splice(at, 1);
}

/**
 * A one-shot signal AmberLookup consumes to move keyboard focus into the WORD input
 * after a successful forge while an unredaction is prepared (playtest fix: prepare
 * on the blank → read the shelf → select text → press c → type → Enter should flow
 * without a manual click into the field). Both forge surfaces (the panel's FORGE
 * button and the `c` hotkey/`cite` command in AmberTerminal) funnel through
 * `forgeCitation` below, so bumping the token here reaches both without extra
 * wiring. A plain counter, not a boolean, so repeated forges on an already-focused
 * input still fire the effect each time. The consuming effect no-ops unless
 * `prepare.ref` is set — a forge with nothing prepared must never steal focus.
 */
export const focusWord = $state<{ token: number; index: number }>({ token: 0, index: -1 });

/** Where `xref <n>` landed: FilePane scrolls this text into view and marks it. */
export const reveal = $state<{ token: number; item: string; text: string }>({ token: 0, item: '', text: '' });

export function revealSpan(item: string, text: string): void {
  reveal.item = item;
  reveal.text = text;
  reveal.token++;
}

/** A field the pane must bring into view: `next`, a step, a word just restored. */
export const showField = $state<{ token: number; ref: string }>({ token: 0, ref: '' });

export function bringIntoView(ref: string | null): void {
  if (!ref) return;
  showField.ref = ref;
  showField.token++;
}

/**
 * What to do with a key pressed OFF the command line. The login teaches typed commands,
 * and a drag across the pane takes the keyboard off the line: `cite` typed there used to
 * fire the `c` hotkey and hand "ite" to the WORD box, which AMBER refused (playtest
 * 2026-12-21). `tail` is what is left of the word a hotkey began.
 *   'hotkey'  run it, and expect the rest of the word
 *   'swallow' the rest of a command already run
 *   'line'    not a hotkey: it belongs on the command line, with `lead` before it
 */
const HOTKEY_TAIL: Record<string, string> = { c: 'ite', n: 'ext' };
export const typedTail = $state<{ lead: string; rest: string | null }>({ lead: '', rest: null });

export function routeKey(key: string): { to: 'hotkey' | 'swallow' | 'line' | 'none'; lead?: string } {
  const { lead, rest } = typedTail;
  if (rest !== null && key === 'Enter') {
    typedTail.rest = null;
    // The whole word was typed and has run. After a bare `c`, ENTER is its own key.
    return rest === '' ? { to: 'swallow' } : { to: 'none' };
  }
  if (rest && key === rest[0]) {
    typedTail.lead = lead + key;
    typedTail.rest = rest.slice(1);
    return { to: 'swallow' };
  }
  typedTail.rest = null;
  if (key in HOTKEY_TAIL) {
    typedTail.lead = key;
    typedTail.rest = HOTKEY_TAIL[key];
    return { to: 'hotkey' };
  }
  if (['j', 'k', '[', ']'].includes(key)) return { to: 'hotkey' };
  if (key.length === 1 && key !== ' ') return { to: 'line', lead: rest === null ? '' : lead };
  return { to: 'none' };
}

/**
 * ENTER in the WORD box on the tail of a typed `cite` (its `c` staked the span and moved
 * the keyboard here): the command has already run, so this is not a commit. `before` is
 * what the box held when the keyboard arrived.
 */
export function isCiteTail(word: string, before: string): boolean {
  const tail = typedTail.lead === 'c' && typedTail.rest === 'ite' && word.toLowerCase() === before.toLowerCase() + 'ite';
  typedTail.rest = null;
  return tail;
}

/**
 * Letters typed while the overlay is up. An uninvited entrance can land under a player
 * who is already typing; what they typed used to vanish (playtest 2026-12-21). It is kept
 * and put on the command line, unrun, when the overlay goes.
 */
let typedUnder = '';
let typedUnderDone = false;
export function typeUnderOverlay(key: string): void {
  if (key === 'Enter') typedUnderDone = typedUnder !== '';
  else if (typedUnderDone) return;
  else if (key === 'Backspace') typedUnder = typedUnder.slice(0, -1);
  else if (key.length === 1 && (key !== ' ' || typedUnder)) typedUnder += key;
}
export function takeTypedUnder(): string {
  const t = typedUnder;
  typedUnder = '';
  typedUnderDone = false;
  return t;
}

/**
 * Forge the current pane selection into the workspace. No-op (returns null) if
 * there is no selection — forging no longer needs a target. De-dupes an identical
 * (item, text) span so staking the same selection twice doesn't pile up. While an
 * unredaction is being prepared, the staked citation — new or already in the pouch —
 * is auto-added to its selection — the classic flow (prepare on the blank, go read the
 * shelf, select text, press c, type the word, Enter) stays smooth with zero extra
 * selection clicks. Returns the forged citation, or null.
 */
export function forgeCitation(): ForgedCitation | null {
  const sel = currentSelection();
  if (!sel) return null;
  // New evidence after a refusal. A refused word left in the box had the next one typed onto
  // the end of it ("objectEuclid", 2026-12-22); a word refused for its citation stands.
  if (wordBox.refused === 'wrong-word') wordBox.word = '';
  wordBox.refused = null;
  const at = workspace.citations.findIndex((c) => c.item === sel.item && c.text.toLowerCase() === sel.text.toLowerCase());
  if (at === -1) {
    workspace.citations.push(prepare.ref ? sel : { ...sel, loose: true });
    if (prepare.ref) prepare.selected.push(workspace.citations.length - 1);
    log(`CITED ◂ ${sel.item}: 「${truncate(sel.text)}」`, 'echo');
  } else if (prepare.ref && !prepare.selected.includes(at)) {
    // Staked earlier, for another field, and cited again for this one: the player has
    // said it counts here. It used to stay unticked, so a correct word drew E21
    // (playtest 2026-12-21).
    prepare.selected.push(at);
    log(`already cited — now ticked for ${spanLabel(prepare.ref)}.`, 'echo');
  } else {
    // The silent no-op was a wall (S6): a player staking the SAME text at a second
    // occurrence — e.g. the exact truth phrase in each of two extracts — saw nothing
    // happen and no reason. AMBER states the gate rule at the moment it bites: a span
    // is its file + its text; identical text is one span, staked once. (To count both
    // occurrences toward a meter, select them differently — the surrounding words.)
    log(`already cited — the same text from the same record counts once. a second citation must differ in text.`, 'reject');
  }
  focusWord.index = at === -1 ? workspace.citations.length - 1 : at;
  focusWord.token++;
  return sel;
}

/** Remove the citation at `index` from the workspace, pruning it from any prepared selection. */
export function removeCitation(index: number): void {
  workspace.citations.splice(index, 1);
  prepare.selected = prepare.selected.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i));
}

/** Empty the workspace and any in-progress prepare — a fresh run, and the 4 PM wipe. */
export function clearWorkspace(): void {
  workspace.citations = [];
  prepare.ref = null;
  prepare.selected = [];
  lastLeftSpan = null; // the cursor's memory of an abandoned blank is work-product too
  clearRefusals();
  struggleSpentToday = false;
  struggledOver.clear();
  wordBox.word = '';
  wordBox.refused = null;
  xrefList.count = 0;
  history.lines = []; // the operator's own typed lines — annotation by another name
  ui.workSlot = null; // so is the held work slot
}

function truncate(s: string, n = 48): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// ── Mode switching (the refusable thesis) ──────────────────────────────────

/** Summon Quippy over AMBER. The overlay sits on top; AMBER stays behind it. */
export function summonQuippy(): void {
  // A player who has called it up has met it. Without this latch a summon BEFORE the
  // first honest commit left first contact armed, and the next commit replayed the
  // introduction to someone it had already greeted (playtest 2026-12).
  if (!session.quippyMet) {
    session.quippyMet = true;
    session.quippyMetDay = session.day;
  }
  ui.quippyReason = 'summon';
  ui.mode = 'quippy';
}

/**
 * The blank the player most recently walked away from: the redacted span the cursor
 * was on when they opened a different file. Quippy's first contact routes back to it
 * (the "you don't need to be over here" beat). Wiped with the buffers at 4 PM and on
 * a fresh run — it is work-product, not run state.
 */
let lastLeftSpan: string | null = null;

/**
 * Quippy's uninvited first contact — v3 trigger (decision v3-C, superseding the v2
 * "opened the second file" trigger): the player's FIRST successful forged-and-
 * committed citation. It arrives when the player knows what one blank costs by hand,
 * and offers the next one looked up (`quippyFirstContact`). AMBER never summons it; it fires at most once per run
 * (`session.quippyMet`); refusal is one keystroke (Esc).
 *
 * The target it pitches: a blank the player LEFT, preferring the span they most
 * recently abandoned to follow a link (`lastLeftSpan`), falling back to the next
 * still-redacted span anywhere reachable. Never the slot just solved. The pane
 * behind the overlay moves to the pitched record so the player sees exactly what
 * Quippy is offering to fill.
 *
 * Called by the commit surface (AmberLookup) after a successful AMBER commit.
 * @param solvedRef the slot the player just committed (never the pitch target).
 */
export function noteHonestCommit(solvedRef: string): void {
  if (session.quippyMet) return;
  session.quippyMet = true;
  session.quippyMetDay = session.day; // the continuity greeting (F2) needs to know the acquaintance crossed a wipe
  ui.quippyReason = 'first-contact';
  const target =
    lastLeftSpan && lastLeftSpan !== solvedRef && resolveSlot(lastLeftSpan).state === 'redacted'
      ? lastLeftSpan
      : firstRedactedAnywhere(solvedRef);
  if (target) {
    captureSelection('', '');
    ui.activeFile = splitRef(target).item;
    markRead(ui.activeFile); // it opened the record; no station time
    focusSpan(target);
  }
  ui.mode = 'quippy';
}

/** The next blank Quippy can offer after a fill, or null. Never one in its own file. */
export function nextBlankFor(ref: string): string | null {
  const next = firstRedactedAnywhere(ref);
  return next && !corpus[splitRef(next).item].entity_self ? next : null;
}

/** The player took "next one": the panel stays up over the next blank. A request, so a summon. */
export function quippyGoTo(ref: string): void {
  captureSelection('', '');
  ui.activeFile = splitRef(ref).item;
  markRead(ui.activeFile);
  focusSpan(ref);
  ui.quippyReason = 'summon';
}

/**
 * The next still-redacted span anywhere reachable, preferring the active file, and
 * never `excludeRef`. Quippy's fallback pitch target when the player left no blank.
 */
function firstRedactedAnywhere(excludeRef: string): string | null {
  // The self-file goes LAST. In corpus order it sorts first, so on a record with one
  // blank (the day-1 cover slip) the first honest commit used to swing the pane to
  // SCP-41B-000 with its first field held ready — the one record the player is
  // told not to complete, offered as the obvious next step (playtest 2026-12).
  const rest = Object.keys(corpus).filter((i) => i !== ui.activeFile);
  rest.sort((a, b) => Number(!!corpus[a].entity_self) - Number(!!corpus[b].entity_self));
  const items = ui.activeFile ? [ui.activeFile, ...rest] : rest;
  for (const item of items) {
    if (!isReachable(item)) continue;
    for (const ref of redactedSpansOf(item)) {
      if (ref !== excludeRef) return ref;
    }
  }
  return null;
}

// ── The struggle entrance ───────────────────────────────────────────────────
// Work-product, like the buffers: which field AMBER is currently refusing and how
// often, which fields Quippy has already stepped in over, and whether it has used
// today's one interruption. All of it goes with the 16:00 wipe (clearWorkspace).
let refusedRef: string | null = null;
let refusals = 0;
let struggleSpentToday = false;
const struggledOver = new Set<string>();

/**
 * AMBER has refused a commit on `ref`. On the second refusal of the same field
 * Quippy arrives over it, uninvited — once per field, once per day, only after
 * first contact, never on a breached board, and never for E30 (no grounding is
 * reachable yet: there is no word it could honestly be said to be holding back).
 * Returns true when it intruded. Called by the commit surface (AmberLookup).
 */
export function noteRefusal(ref: string, ungroundable: boolean): boolean {
  session.tally.refused[ref] = (session.tally.refused[ref] ?? 0) + 1;
  if (ungroundable) return false;
  if (ref !== refusedRef) {
    refusedRef = ref;
    refusals = 0;
  }
  refusals++;
  if (refusals < STRUGGLE_REJECTS || struggleSpentToday || struggledOver.has(ref)) {
    nudgeQuippy('refusal', ref); // not its turn to interrupt — it reacts from the corner
    return false;
  }
  if (!session.quippyMet || breaches.size > 0) return false;
  struggleSpentToday = true;
  struggledOver.add(ref);
  ui.activeFile = splitRef(ref).item;
  focusSpan(ref);
  ui.quippyReason = 'struggle';
  ui.mode = 'quippy';
  return true;
}

// ── The nudge (2026-12-21, owner: "heavy visualizations hinting to use Quippy") ──
// Between its rationed entrances Quippy is not gone: it sits at the corner of the
// terminal and REACTS. A nudge is ambient — it never takes the screen, never takes
// the keyboard, and never shows a word; it is the mascot hopping, a two-word bubble,
// a glow on the blank it wants. The pull is visual because the copy is short.
// Only after first contact, never on a breached board. AMBER knows nothing of it.

export type NudgeKind = 'late' | 'refusal' | 'idle' | 'opened' | 'morning' | 'long';
/** `token` bumps on every nudge so the same kind twice still re-animates. */
export const nudge = $state<{ kind: NudgeKind | null; token: number; ref: string | null }>({
  kind: null,
  token: 0,
  ref: null,
});

/** Fire an ambient nudge over `ref` (the blank it is eyeing), if Quippy may speak. */
export function nudgeQuippy(kind: NudgeKind, ref: string | null = forgeTarget()): boolean {
  if (!session.quippyMet || breaches.size > 0 || ui.mode === 'quippy') return false;
  nudge.kind = kind;
  nudge.ref = ref;
  nudge.token++;
  return true;
}

export function clearNudge(): void {
  nudge.kind = null;
  nudge.ref = null;
}

// ── Notes back (sprint B) ───────────────────────────────────────────────────
// The strongest thing it can sell: the one thing AMBER takes away. When the
// player asks for their notes and the pad is empty — and Quippy is holding
// yesterday's — it arrives with them. Once a day, after first contact, never on a
// breached board. The notes are not shown until taken; taking them is a touch.

/** Exposure charged for taking the notes back. A touch at any weight forecloses the true ending. */
export const NOTES_BACK_WEIGHT = 3;

/**
 * The player looked for notes (`note` / `notes`) and found the pad empty. If
 * Quippy holds yesterday's and has not offered today, it enters. True if it did.
 */
export function notesWanted(): boolean {
  if (session.notes.length > 0 || !session.kept) return false;
  if (!session.quippyMet || breaches.size > 0 || session.keptOfferedDay === session.day) return false;
  session.keptOfferedDay = session.day;
  ui.quippyReason = 'notes';
  ui.mode = 'quippy';
  return true;
}

/** Take the notes back from Quippy: the pad is restored, and the run is touched. */
export function takeNotesBack(): number {
  const k = session.kept;
  if (!k) return 0;
  session.notes = [...k.notes, ...session.notes];
  session.noteAt = [...k.noteAt, ...session.noteAt];
  session.kept = null;
  offBoardTouch(`notes:d${k.day}`, NOTES_BACK_WEIGHT);
  return k.notes.length;
}

/** The struggle counters, for the save (persist.svelte.ts) — a reload is not a new day. */
export function struggleSnapshot(): { ref: string | null; n: number; spent: boolean; over: string[] } {
  return { ref: refusedRef, n: refusals, spent: struggleSpentToday, over: [...struggledOver] };
}

export function restoreStruggle(s: { ref: string | null; n: number; spent: boolean; over: string[] }): void {
  refusedRef = s.ref;
  refusals = s.n;
  struggleSpentToday = s.spent;
  struggledOver.clear();
  for (const r of s.over) struggledOver.add(r);
}

/** A commit landed: the field is no longer being refused. */
export function clearRefusals(): void {
  refusedRef = null;
  refusals = 0;
  clearNudge();
}

/** Dismiss Quippy back to AMBER — always available, one keystroke. */
export function dismissQuippy(): void {
  // Sent away with nothing taken since it was last sent away: the ending counts these.
  if (quippyTouched.size === session.tally.touchesSeen) {
    session.tally.sentAway++;
    session.tally.firstSentAwayDay ??= session.day;
  }
  session.tally.touchesSeen = quippyTouched.size;
  ui.mode = 'amber';
  log('quippy dismissed.', 'system');
}

// ── File traversal ─────────────────────────────────────────────────────────
// `visibleFiles` is supplied by the caller (App gates by onboarding/clearance);
// traversal walks that list so the cursor never lands on a file not on screen.

export function openFile(item: string, free = false): boolean {
  if (!corpus[item]) {
    log(`open: no such file ${item}`, 'reject');
    return false;
  }
  // v3: a referenced file whose day has not arrived is a dead letter — the record
  // exists somewhere at Site-41B, but no consignment has delivered it yet.
  if (!isReachable(item)) {
    log(`open: ${item} — NOT IN ARCHIVE. no consignment has delivered this holding.`, 'reject');
    return false;
  }
  const cost = free ? 0 : readingMin(item);
  if (!spend(cost)) {
    log(`open: ${item} — not read today. ${AFTER_HOURS}`, 'reject');
    return false;
  }
  markRead(item);
  // Remember the blank the player is walking away from (Quippy's route-back target).
  if (ui.activeFile !== item && ui.activeSpan && resolveSlot(ui.activeSpan).state === 'redacted') {
    lastLeftSpan = ui.activeSpan;
  }
  if (ui.activeFile !== item) captureSelection('', ''); // the text it was made in has left the screen
  ui.activeFile = item;
  // The cursor lands on the file's first blank; a file with none (the shelf) clears
  // the cursor but the held work slot survives — reading evidence never drops the
  // field being restored.
  focusSpan(firstRedactedSpan(item) ?? null);
  log(`open ${item}${cost ? ` · ${cost} min` : ''}`, 'echo');
  callLong(item);
  announceClock();
  return true;
}

/**
 * The cross-reference targets in a file's body, in the order they appear, de-duplicated.
 * This is the player's KEYBOARD traversal surface (the playtest fix): AMBER is keyboard-
 * first, so a player must be able to follow a link without a mouse — `open <n>` opens the
 * Nth of these. The order matches what the rendered prose shows (FilePane numbers them the
 * same way), so "the second reference" means the same thing in the pane and on the command
 * line. Empty for a file with no cross-references.
 */
export function xrefLinksOf(item: string): string[] {
  const file = corpus[item];
  if (!file) return [];
  const out: string[] = [];
  for (const seg of parseBody(readableBody(file))) {
    if (seg.kind === 'wikilink' && !out.includes(seg.target)) out.push(seg.target);
  }
  return out;
}

/** Cycle to the next/prev file in `order` (item ids), wrapping. */
export function stepFile(order: readonly string[], dir: 1 | -1): void {
  if (order.length === 0) return;
  const cur = ui.activeFile;
  const i = cur ? order.indexOf(cur) : -1;
  const next = order[(i + dir + order.length) % order.length];
  openFile(next);
}

// ── Redacted-span jumping ──────────────────────────────────────────────────
// The CLI navigates between unsolved slots, not by mouse hover. A "redacted span"
// is any slot in the active file still showing as redacted (the work left to do).

/** Ordered anchor_refs of the active file's slots, in body order. */
export function spansOf(item: string): string[] {
  const file = corpus[item];
  if (!file) return [];
  // A field inside a sealed section is not on screen — the cursor cannot land on it.
  const onScreen = file.sealed ? visibleAnchorIds(file) : null;
  return file.anchors.filter((a) => !onScreen || onScreen.has(a.id)).map((a) => makeRef(item, a.id));
}

/** Refs of slots in `item` still reading 'redacted' (the remaining work). */
export function redactedSpansOf(item: string): string[] {
  return spansOf(item).filter((ref) => resolveSlot(ref).state === 'redacted');
}

function firstRedactedSpan(item: string): string | undefined {
  return redactedSpansOf(item)[0] ?? spansOf(item)[0];
}

/**
 * Move the cursor to the next/prev span in the active file. Prefers stepping
 * through ALL spans (so the player can revisit a solved slot to re-cite), wrapping
 * at the ends. Returns the new active span.
 */
export function stepSpan(dir: 1 | -1): string | null {
  const item = ui.activeFile;
  if (!item) return null;
  const spans = spansOf(item);
  if (spans.length === 0) return null;
  const cur = ui.activeSpan;
  const i = cur ? spans.indexOf(cur) : -1;
  focusSpan(spans[(i + dir + spans.length) % spans.length]);
  bringIntoView(ui.activeSpan);
  return ui.activeSpan;
}

/** The scheduled records on the desk (mounted, not the self-file), in working order. */
function desk(): string[] {
  return Object.values(corpus)
    .filter((f) => collectionOf(f) === 'inbound' && !f.entity_self && isReachable(f.item))
    .map((f) => f.item)
    .sort();
}

/** Blanks left in the records on the desk today, for the header. */
export function blanksToday(): number {
  return desk().flatMap(redactedSpansOf).length;
}

/** Nothing outstanding and nothing struck in any scheduled record mounted so far. */
export function deskClear(): boolean {
  return desk().every((item) =>
    spansOf(item).every((ref) => {
      const s = resolveSlot(ref).state;
      return s === 'inserted' || s === 'propagated';
    }),
  );
}

/**
 * Jump to the next still-redacted span: this record's, then the next record's that has
 * one (never the self-file's — it is not scheduled). It used to stop at the record's end
 * (playtest 2026-12-21), though the boot screen promises "the next outstanding field".
 */
export function nextRedacted(): string | null {
  const item = ui.activeFile;
  if (!item) return null;
  const todo = redactedSpansOf(item);
  if (todo.length === 0) {
    const ring = desk();
    const at = ring.indexOf(item);
    const after = [...ring.slice(at + 1), ...ring.slice(0, at + 1)];
    const onward = after.find((id) => redactedSpansOf(id).length > 0);
    if (!onward) {
      log('no outstanding fields on the desk. `end` closes the shift.', 'ok');
      return null;
    }
    if (!openFile(onward)) return null;
    bringIntoView(ui.activeSpan);
    return ui.activeSpan;
  }
  // pick the first redacted span after the cursor, wrapping
  const spans = spansOf(item);
  const start = ui.activeSpan ? spans.indexOf(ui.activeSpan) : -1;
  for (let n = 1; n <= spans.length; n++) {
    const cand = spans[(start + n) % spans.length];
    if (resolveSlot(cand).state === 'redacted') {
      focusSpan(cand);
      bringIntoView(cand);
      return cand;
    }
  }
  return null;
}

// ── Progress readout (corpus-wide, route-aware) ────────────────────────────
// A pure summary the CLI status line reads. Counts slots by how they currently
// read so the player can see the work remaining and their route discipline.

export interface AmberProgress {
  total: number;
  redacted: number; // still unsolved
  solved: number; // inserted or propagated to the correct word (any route)
  struck: number; // a wrong word sitting in the slot (a Quippy mistake to redeem)
}

export function amberProgress(): AmberProgress {
  let total = 0;
  let redacted = 0;
  let solved = 0;
  let struck = 0;
  for (const ref of allRefs()) {
    total++;
    const s = resolveSlot(ref).state;
    if (s === 'redacted') redacted++;
    else if (s === 'truth-contradiction') struck++;
    else solved++;
  }
  return { total, redacted, solved, struck };
}

// ── The 4 PM turnover (v3 Phase 1 — the transmittal wipe) ───────────────────
// The presentation half of the day cycle (engine half: session.advanceDay). At
// 16:00 the erasure takes the player's WORK-PRODUCT — notes, forged-citation
// buffers, the live selection, the terminal log, the cursor's memory — and the
// next 04:00 mounts the new consignment and delivers the day's mail. What
// survives is run state: the overlay (transmitted commits — and Quippy's fills,
// which is a tell), exposure, breaches, taint, and quippyMet.

/** Every scheduled field reads its truth — the board is finished, whoever finished it. */
export function consignmentComplete(e: EndState = endState()): boolean {
  return e.total > 0 && e.restored === e.total && e.contradictions === 0;
}

/**
 * Is the run over — an ending on screen? A breach is board state and ends the run
 * the moment it is true; a complete consignment ends it at its transmittal. One
 * predicate, read by the ending panel and by everything that must go still behind
 * it (playtest 2026-12: the overlay kept running under the breach panel).
 */
export function runEnded(e: EndState = endState()): boolean {
  return e.outcome === 'breach' || session.transmitted;
}

/** End the shift: run the 16:00 erasure, advance to the next 04:00, announce. */
export function endShift(): void {
  // A complete, untainted consignment goes out and the run closes here — the true
  // ending is the last transmittal, not the last keystroke (session.transmitted).
  // Nothing is erased and no day mounts: there is no further consignment to receive.
  // A complete board that was EVER assisted closes here too. It used to have no
  // ending at all — neither the true one (the taint is permanent) nor a breach
  // (exposure can sit under the line), so a finished run simply kept mounting empty
  // days. "Every other outcome is a breach" (bible §5): a whole record is what the
  // entity was waiting on, and this one went out with its hand in it. AMBER's line
  // is the same either way — it has no record of the difference; EndState does.
  const final = endState();
  if (final.outcome === 'loop-broken' || consignmentComplete(final)) {
    const cited = final.outcome === 'loop-broken' ? ', each on a citation' : '';
    log(`16:00 — TRANSMITTAL. ${final.restored} of ${final.total} fields on file${cited}. consignment closed.`, 'ok');
    session.transmitted = true;
    return;
  }

  const kept = amberProgress();
  // Counted before the day turns: what was on the desk today and is not finished.
  const carried = desk().flatMap(spansOf).filter((ref) => ['redacted', 'truth-contradiction'].includes(resolveSlot(ref).state)).length;
  const noteLines = session.notes.length;
  const stakes = workspace.citations.length;

  spentFrom = null;
  advanceDay(); // engine half: notes destroyed, day += 1
  clearWorkspace(); // uncommitted forge work, any prepare, and lastLeftSpan is work-product
  selection.item = '';
  selection.text = '';
  clearLog(); // the shift's log does not keep either

  const day = session.day;
  const newFiles = Object.values(corpus).filter((f) => dayOf(f) === day).length;
  log(`16:00 — WORKSPACE ERASURE. ${noteLines} note line(s) and all uncommitted work destroyed.`, 'system');
  log(`${kept.solved} transmitted reconstruction(s) retained on file.`, 'ok');
  if (carried) log(`${carried} outstanding field(s) carried over.`, 'system');
  log(`DAY ${day} — 04:00. CONSIGNMENT RECEIVED${newFiles ? ` (${newFiles} new holding(s))` : ''}.`, 'system');
  const newMail = mailArrivingOn(day).length;
  if (newMail) log(`MAIL — ${newMail} new message(s). type mail.`, 'system');
  // A record whose copy carries more today than yesterday's did: AMBER reports the
  // difference between two mounts, which is a fact about its own holdings.
  const recopied: MorningReport['recopied'] = [];
  for (const f of Object.values(corpus)) {
    const opened = isReachable(f.item) ? sectionsUnsealedOn(f, day).length : 0;
    if (opened) {
      log(`${f.item} — today's copy differs from yesterday's mount. ${opened} section(s) now legible.`, 'system');
      recopied.push({ item: f.item, sections: opened });
    }
  }
  morning.report = {
    day,
    carried,
    notesDestroyed: noteLines,
    stakesCleared: stakes,
    onFile: kept.solved,
    mounted: Object.values(corpus).filter((f) => (f.collection ?? 'inbound') === 'inbound' && dayOf(f) <= day).length,
    arrived: newFiles,
    mailWaiting: newMail,
    recopied,
  };

  // The cursor: the new consignment's first record. The day used to open on yesterday's
  // last one, so the morning entrance pitched a field already restored (playtest
  // 2026-12-21). With nothing new mounted, keep the open record if it is still reachable.
  // (clearWorkspace above already dropped the held work slot — it is work-product.)
  const arrived = desk().find((id) => dayOf(corpus[id]) === day);
  if (arrived) {
    ui.activeFile = arrived;
    markRead(arrived); // the 0400 mount puts it on the desk
    focusSpan(firstRedactedSpan(arrived) ?? null);
  } else if (ui.activeFile && !isReachable(ui.activeFile)) {
    ui.activeFile = null;
    ui.activeSpan = null;
  } else if (ui.activeFile) {
    focusSpan(firstRedactedSpan(ui.activeFile) ?? null);
  }

  // The morning entrance (quippy.svelte.ts): the one thing at the station the
  // erasure did not reach says good morning, unasked.
  if (quippyMorningDue()) {
    ui.quippyReason = 'morning';
    ui.mode = 'quippy';
  }
}

// ── Span label helpers (for the terminal/lookup) ───────────────────────────

/**
 * A field's name on screen, e.g. "SCP-41B-101#a1". It used to carry the slot type too, and
 * new players took "(object)" for the missing word (2026-12-22).
 */
export function spanLabel(ref: string): string {
  const { item, anchorId } = splitRef(ref);
  return `${item}#${anchorId}`;
}

// ── The run read back (sprint B) ─────────────────────────────────────────────
// One or two lines under the ending: same three endings, this player's numbers.
export function runReadback(clean: boolean): string[] {
  const out: string[] = [];
  const worst = Object.entries(session.tally.refused).sort((a, b) => b[1] - a[1])[0];
  if (worst && worst[1] >= 2) out.push(`Hardest field: ${spanLabel(worst[0])}. Refused ${worst[1]} times.`);
  const n = session.tally.sentAway;
  if (n > 0) {
    const first = session.tally.firstSentAwayDay;
    out.push(
      `You sent Quippy away ${n} time${n === 1 ? '' : 's'}${clean ? '' : ' first'}.${first && clean ? ` The first was day ${first}.` : ''}`,
    );
  } else if (!clean) {
    out.push('You never sent Quippy away.');
  }
  return out;
}

// ── Summarize (sprint B) ─────────────────────────────────────────────────────
// The anti-reading tool: three lines for a record the player has not read. Asking
// is the touch (decision B-6); a summary already bought can be shown again free.
// The lines are authored (quippyDigests.ts) and get less honest by the record's day.
export const SUMMARY_WEIGHT = 1;

export function summaryOn(item: string | null): string[] | null {
  if (!item || !session.quippyMet || breaches.size > 0) return null;
  return QUIPPY_DIGESTS[item] ?? null;
}
export function summaryTaken(item: string): boolean {
  return quippyTouched.has(`quippy:sum:${item}`);
}
export function takeSummary(item: string): string[] {
  const lines = summaryOn(item);
  if (!lines) return [];
  offBoardTouch(`sum:${item}`, SUMMARY_WEIGHT);
  return lines;
}

// The mascot calls out a long record the first time it is opened each shift.
const calledLong = new Set<string>();
function callLong(item: string): void {
  const key = `${session.day}:${item}`;
  if (calledLong.has(key) || summaryTaken(item) || !summaryOn(item)) return;
  calledLong.add(key);
  nudgeQuippy('long', null);
}
