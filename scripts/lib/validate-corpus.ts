// Cross-file corpus invariants. Pure over a parsed set of ScpFiles — no filesystem —
// so each rule is unit-testable on in-memory fixtures (story C2t).
// Mirrors technical_document.md §8 step 3 (rules 2–4) and CLAUDE.md "Cross-file invariants".

import type { ScpFile } from '../../src/lib/corpus.ts';
import { ANCHOR_TOKEN, WIKILINK } from './parse-entry.ts';

/** A single validation failure. Multiple are collected and reported together. */
export interface ValidationError {
  rule: string;
  message: string;
  file?: string;
}

export class CorpusValidationError extends Error {
  constructor(public errors: ValidationError[]) {
    super(
      `corpus validation failed (${errors.length} error${errors.length === 1 ? '' : 's'}):\n` +
        errors.map((e) => `  [${e.rule}] ${e.file ? e.file + ': ' : ''}${e.message}`).join('\n'),
    );
    this.name = 'CorpusValidationError';
  }
}

/** Build-time options. `allowIncomplete` relaxes the must-have-a-self-file rule. */
export interface ValidateOptions {
  /**
   * When true, the "exactly one entity_self" rule is relaxed to "at most one":
   * a corpus with NO self-file is allowed. This is the escape hatch for deleting
   * the placeholder SCP-41B-000 before the real Quippy self-file is authored —
   * `npm run build:corpus -- --allow-incomplete` keeps the build green in the gap.
   * (More than one self-file is always an error.)
   */
  allowIncomplete?: boolean;
}

/**
 * Validate every cross-file invariant over the full set. Collects all failures
 * rather than throwing on the first, so authors see every problem in one build.
 * Returns the error list (empty = valid); the build driver turns a non-empty
 * list into a CorpusValidationError.
 */
export function validateCorpus(files: ScpFile[], opts: ValidateOptions = {}): ValidationError[] {
  const errors: ValidationError[] = [];
  const byItem = new Map<string, ScpFile>();

  // Duplicate item ids would make xref/propagation resolution ambiguous.
  for (const f of files) {
    if (byItem.has(f.item)) {
      errors.push({
        rule: 'unique-item',
        message: `duplicate item id "${f.item}"`,
        file: f.item,
      });
    }
    byItem.set(f.item, f);
  }

  errors.push(...checkEntitySelf(files, opts.allowIncomplete));
  errors.push(...checkXrefs(files, byItem));
  errors.push(...checkGroundingCiteable(files, byItem));
  errors.push(...checkInferenceWinnable(files));

  return errors;
}

/** Rule 4: exactly one file has entity_self: true (at most one if allowIncomplete). */
export function checkEntitySelf(files: ScpFile[], allowIncomplete = false): ValidationError[] {
  const selves = files.filter((f) => f.entity_self);
  if (selves.length === 1) return [];
  if (selves.length === 0) {
    if (allowIncomplete) return []; // explicit gap: placeholder removed, real one not yet authored
    return [{ rule: 'entity-self', message: 'no file sets entity_self: true (exactly one required; pass --allow-incomplete to permit the gap)' }];
  }
  return [
    {
      rule: 'entity-self',
      message: `${selves.length} files set entity_self: true (exactly one allowed): ${selves
        .map((f) => f.item)
        .join(', ')}`,
    },
  ];
}

/**
 * Rule 3: every declared xref resolves to an existing item. Also enforces a
 * BIDIRECTIONAL consistency between frontmatter `xrefs` and body `[[wikilinks]]`
 * (§8 step 2), because the body wikilink is the player's only clickable TRAVERSAL
 * affordance:
 *   - every wikilinked item must be a declared xref (the prose can't link off-graph), and
 *   - every declared xref must appear as a body wikilink (an xref with no body link is a
 *     DEAD TRAVERSAL EDGE — the file is reachable in the graph but the player has no link
 *     to click through to it; this stranded the player at 005/007/009 in playtest).
 * The two together keep the citation graph the engine walks identical to the link graph
 * the player can actually follow.
 */
export function checkXrefs(files: ScpFile[], byItem: Map<string, ScpFile>): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const f of files) {
    for (const ref of f.xrefs) {
      if (!byItem.has(ref)) {
        errors.push({
          rule: 'xref-resolves',
          message: `xref "${ref}" resolves to no existing item`,
          file: f.item,
        });
      }
      if (ref === f.item) {
        errors.push({ rule: 'xref-resolves', message: `xref "${ref}" is a self-reference`, file: f.item });
      }
    }
    const declared = new Set(f.xrefs);
    const linked = new Set<string>();
    for (const m of f.body.matchAll(WIKILINK)) {
      const link = m[1].trim();
      linked.add(link);
      if (!declared.has(link)) {
        errors.push({
          rule: 'wikilink-declared',
          message: `body wikilink [[${link}]] is not declared in xrefs`,
          file: f.item,
        });
      }
    }
    // Forward direction: a declared xref with no clickable body link is a dead edge.
    for (const ref of f.xrefs) {
      if (ref !== f.item && byItem.has(ref) && !linked.has(ref)) {
        errors.push({
          rule: 'xref-linked',
          message: `xref "${ref}" has no body wikilink [[${ref}]] — a dead traversal edge (the player can reach it in the graph but has no link to click)`,
          file: f.item,
        });
      }
    }
  }
  return errors;
}

/**
 * Does `body` contain `word` as plain prose — i.e. literally present, outside any
 * `⟦anchor⟧` redaction token (a slot showing its own redacted word doesn't count as
 * grounding it). Case-insensitive; the comparison both sides see is the same one the
 * runtime citation gate mirrors, so "citeable at build" == "citeable at play". Body
 * is already comment-free (stripComments at parse time).
 */
export function bodyContainsWord(body: string, word: string): boolean {
  const plain = body.replace(ANCHOR_TOKEN, ' '); // a slot's own bar never grounds the word
  return plain.toLowerCase().includes(word.toLowerCase());
}

/**
 * The grounding winnability guarantee. For a **teaching** slot, every file it says to
 * cite (`grounding.citeIn`) must (a) exist and (b) actually hold the slot's truth word
 * as plain text — so "the word is really citeable there" is a build error, not a
 * runtime surprise. Each cited file must also be a declared xref of the carrying file,
 * so the followable link the player traverses to find the word actually exists.
 *
 * Under the forged-citation verb (Phase 3 — design_note_forged_citations.md) `citeIn`
 * is NO LONGER the play-time gate: at play, AMBER accepts ANY forged span from a
 * reachable file that carries the word. `citeIn`'s job is now this BUILD-TIME
 * WINNABILITY GUARANTEE — it proves at least one reachable grounding exists for every
 * teaching slot, which is what keeps the no-Quippy win reachable. The check is
 * unchanged; only its role moved (gate → guarantee).
 *
 * **inference** slots ground by parallel context, not literal co-occurrence; they
 * carry no citeIn and are not checked here (their threshold is validated for shape at
 * parse time).
 *
 * v3 (Phase 1) — the reachability half of the guarantee moves to the DAY model:
 *  - a cited INBOUND file must mount **no later than** the citing file
 *    (`dayOf(cited) <= dayOf(f)`) — grounding that arrives after the slot debuts
 *    would leave the slot unwinnable on its own day;
 *  - a cited LOCAL (shelf) file is always reachable and needs **no declared xref** —
 *    the shelf is on the desk, not behind a link (a Site-41B document would not
 *    reference the receiving site's own reference volumes). The xref requirement
 *    stays for inbound→inbound cites: the reference the player follows to DISCOVER
 *    the grounding must exist in the prose.
 */

/** A file's mount day for validation: local ⇒ 0 (always here); inbound ⇒ day ?? 1. */
function dayOf(f: ScpFile): number {
  return (f.collection ?? 'inbound') === 'local' ? 0 : (f.day ?? 1);
}

export function checkGroundingCiteable(
  files: ScpFile[],
  byItem: Map<string, ScpFile>,
): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const f of files) {
    const xrefs = new Set(f.xrefs);
    for (const a of f.anchors) {
      if (a.grounding.kind !== 'teaching') continue;
      const ref = `${f.item}#${a.id}`;
      for (const target of a.grounding.citeIn) {
        const cited = byItem.get(target);
        if (!cited) {
          errors.push({
            rule: 'grounding-citeable',
            message: `${ref} grounding.citeIn names "${target}", which resolves to no existing item`,
            file: f.item,
          });
          continue;
        }
        if (target === f.item) {
          errors.push({
            rule: 'grounding-citeable',
            message: `${ref} grounding.citeIn names its own file "${target}" (a slot cannot ground itself)`,
            file: f.item,
          });
          continue;
        }
        const citedIsLocal = (cited.collection ?? 'inbound') === 'local';
        if (!citedIsLocal && !xrefs.has(target)) {
          errors.push({
            rule: 'grounding-citeable',
            message: `${ref} grounding.citeIn names "${target}", which is not a declared xref (the cite link must exist; only shelf files need no link)`,
            file: f.item,
          });
        }
        if (dayOf(cited) > dayOf(f)) {
          errors.push({
            rule: 'grounding-citeable',
            message: `${ref} grounding.citeIn names "${target}" (day ${dayOf(cited)}), which mounts AFTER this file (day ${dayOf(f)}) — the grounding must arrive no later than the slot`,
            file: f.item,
          });
        }
        if (!bodyContainsWord(cited.body, a.truth)) {
          errors.push({
            rule: 'grounding-citeable',
            message: `${ref} truth "${a.truth}" does not appear in the clear in cited file "${target}"`,
            file: f.item,
          });
        }
      }
    }
  }
  return errors;
}

/**
 * Count the clear (non-redacted) occurrences of `word` in `body`, case-insensitively.
 * Each occurrence is a span the player could select and stake, and commit's dedup key
 * is (item, lowercased text) — so two occurrences inside ONE file are two distinct
 * stakeable spans, both counting toward an inference threshold.
 */
function countClearOccurrences(body: string, word: string): number {
  const plain = body.replace(ANCHOR_TOKEN, ' ').toLowerCase();
  const needle = word.toLowerCase();
  let n = 0;
  let i = plain.indexOf(needle);
  while (i !== -1) {
    n++;
    i = plain.indexOf(needle, i + needle.length);
  }
  return n;
}

/**
 * The inference-slot winnability guarantee (v3 Phase 4 — S1). Teaching slots carry
 * their proof in `citeIn`; inference slots carry none, so the build must prove the two
 * things the runtime gate will demand of the player on the slot's OWN day:
 *
 *  (a) the ungroundable-gate mirror (`isUngroundable` in game.svelte.ts) — at least one
 *      OTHER anchor sharing the slot's concept key, in a file mounted no later than the
 *      slot. Without a reachable co-carrier every commit rejects 'ungroundable', however
 *      many good spans the player forges. A key-less inference slot can never pass.
 *  (b) the threshold mirror (`corroborates` + the commit dedup) — at least `threshold`
 *      distinct clear spans carrying the truth word across files mounted no later than
 *      the slot, EXCLUDING the slot's own file (a slot's own file can never ground it —
 *      and the self-leak rule forbids the word standing there anyway). Counted per
 *      clear occurrence, matching the (item, lowercased text) dedup at play.
 *
 * Both halves use the day gate the way `checkGroundingCiteable` does for citeIn: a
 * carrier or span that mounts AFTER the slot would leave it unwinnable on its own day.
 * Self-file slots are exempt — the entity is starved, never solved.
 */
export function checkInferenceWinnable(files: ScpFile[]): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const f of files) {
    if (f.entity_self) continue;
    for (const a of f.anchors) {
      if (a.grounding.kind !== 'inference') continue;
      const ref = `${f.item}#${a.id}`;

      // (a) the ungroundable-gate mirror: a same-key co-carrier reachable at the slot's day.
      if (!a.concept) {
        errors.push({
          rule: 'inference-winnable',
          message: `${ref} is an inference slot with no concept key — no co-carrier can ever exist, so every commit would reject 'ungroundable'`,
          file: f.item,
        });
      } else {
        const hasCoCarrier = files.some(
          (g) =>
            dayOf(g) <= dayOf(f) &&
            g.anchors.some((b) => b.concept === a.concept && `${g.item}#${b.id}` !== ref),
        );
        if (!hasCoCarrier) {
          errors.push({
            rule: 'inference-winnable',
            message: `${ref} (key "${a.concept}") has no same-key co-carrier in any file mounted by day ${dayOf(f)} — the slot rejects 'ungroundable' on its own day (a later-day carrier does not count, same as a citeIn that mounts after the slot)`,
            file: f.item,
          });
        }
      }

      // (b) the threshold mirror: enough distinct clear spans, reachable at the slot's day.
      const threshold = a.grounding.threshold;
      let spans = 0;
      for (const g of files) {
        if (g.item === f.item) continue; // a slot's own file can never ground it
        if (dayOf(g) > dayOf(f)) continue; // mounts after the slot — unreachable on its day
        spans += countClearOccurrences(g.body, a.truth);
      }
      if (spans < threshold) {
        errors.push({
          rule: 'inference-winnable',
          message: `${ref} truth "${a.truth}" has ${spans} clear span${spans === 1 ? '' : 's'} across files mounted by day ${dayOf(f)} (own file excluded — it can never ground itself), below its threshold of ${threshold}`,
          file: f.item,
        });
      }
    }
  }
  return errors;
}

/** Re-export so the build driver can surface the per-file token rule alongside these. */
export { ANCHOR_TOKEN };
