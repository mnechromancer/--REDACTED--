// Parse one vault entry (markdown with YAML frontmatter) into an ScpFile.
// Per-file structural validation lives here; cross-file invariants live in
// validate-corpus.ts. Mirrors technical_document.md §8 steps 1–2.

import { load as parseYaml } from 'js-yaml';
import type {
  Anchor,
  BreachEffect,
  Collection,
  Grounding,
  ScpFile,
  SlotType,
} from '../../src/lib/corpus.ts';

const SLOT_TYPES: ReadonlySet<string> = new Set([
  'object',
  'agent',
  'location',
  'outcome',
]);
const BREACH_KINDS: ReadonlySet<string> = new Set([
  'inject_xrefs',
  'corrupt_search',
  'lock_tier',
  'randomize_propagation',
]);

/** Anchor-token markup: ⟦a1⟧ */
export const ANCHOR_TOKEN = /⟦([^⟧]+)⟧/g;
/** Wikilink markup: [[SCP-41B-001]] */
export const WIKILINK = /\[\[([^\]]+)\]\]/g;
/** HTML comments: `<!-- … -->`, including multi-line. */
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

/**
 * Strip HTML comments from body prose so markup inside them is inert. Authors use
 * `<!-- … -->` for re-frame flags and notes; without this, a `⟦id⟧` or `[[link]]`
 * left in a comment would be parsed as a real anchor token / wikilink, dangling
 * the build or rendering a phantom slot. Applied once at parse time so the stored
 * `body` is comment-free and build-time and runtime tokenizing stay identical.
 */
export function stripComments(body: string): string {
  return body.replace(HTML_COMMENT, '');
}

/** Raised for any structural problem in a single file. `file` is set by the caller. */
export class EntryParseError extends Error {
  constructor(
    message: string,
    public file?: string,
  ) {
    super(file ? `${file}: ${message}` : message);
    this.name = 'EntryParseError';
  }
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

/** Split a raw markdown file into its YAML frontmatter block and prose body. */
export function splitFrontmatter(raw: string): { yaml: string; body: string } {
  const m = raw.match(FRONTMATTER);
  if (!m) {
    throw new EntryParseError('no YAML frontmatter block (expected leading ---)');
  }
  // Strip HTML comments from the body up front so every downstream consumer
  // (token validation, wikilink checks, runtime rendering) sees comment-free prose.
  return { yaml: m[1], body: stripComments(m[2]) };
}

function asString(v: unknown, field: string): string {
  if (typeof v !== 'string') {
    throw new EntryParseError(`field "${field}" must be a string`);
  }
  return v;
}

/**
 * Parse an anchor's `grounding` descriptor (v2 reset). A tagged union keyed by
 * `kind`: teaching (cite where the word appears in the clear) or inference (assemble
 * grounding to a threshold). Cross-file checks (do the `citeIn` files actually hold
 * the word?) live in validate-corpus.ts; this only validates shape.
 */
function parseGrounding(v: unknown, anchorId: string): Grounding {
  if (typeof v !== 'object' || v === null) {
    throw new EntryParseError(`anchor "${anchorId}".grounding must be a mapping`);
  }
  const o = v as Record<string, unknown>;
  const kind = asString(o.kind, `anchor "${anchorId}".grounding.kind`);
  if (kind === 'teaching') {
    const citeIn = o.citeIn;
    if (!Array.isArray(citeIn) || citeIn.some((c) => typeof c !== 'string')) {
      throw new EntryParseError(`anchor "${anchorId}".grounding.citeIn must be an array of item ids`);
    }
    if (citeIn.length === 0) {
      throw new EntryParseError(`anchor "${anchorId}".grounding.citeIn must name at least one file`);
    }
    return { kind: 'teaching', citeIn: citeIn as string[] };
  }
  if (kind === 'inference') {
    if (typeof o.threshold !== 'number' || o.threshold <= 0) {
      throw new EntryParseError(`anchor "${anchorId}".grounding.inference requires a positive numeric "threshold"`);
    }
    return { kind: 'inference', threshold: o.threshold };
  }
  throw new EntryParseError(`anchor "${anchorId}".grounding.kind "${kind}" is not teaching|inference`);
}

function parseBreachEffect(v: unknown): BreachEffect {
  if (typeof v !== 'object' || v === null) {
    throw new EntryParseError('breach_effect must be a mapping');
  }
  const o = v as Record<string, unknown>;
  const kind = asString(o.kind, 'breach_effect.kind');
  if (!BREACH_KINDS.has(kind)) {
    throw new EntryParseError(
      `breach_effect.kind "${kind}" is not one of inject_xrefs|corrupt_search|lock_tier|randomize_propagation`,
    );
  }
  if (kind === 'lock_tier') {
    if (typeof o.tier !== 'number') {
      throw new EntryParseError('breach_effect.kind lock_tier requires numeric "tier"');
    }
    return { kind, tier: o.tier };
  }
  if (kind === 'randomize_propagation') {
    if (typeof o.fraction !== 'number') {
      throw new EntryParseError('breach_effect.kind randomize_propagation requires numeric "fraction"');
    }
    return { kind, fraction: o.fraction };
  }
  return { kind: kind as 'inject_xrefs' | 'corrupt_search' };
}

function parseAnchor(v: unknown, idx: number): Anchor {
  if (typeof v !== 'object' || v === null) {
    throw new EntryParseError(`anchors[${idx}] must be a mapping`);
  }
  const o = v as Record<string, unknown>;
  const id = asString(o.id, `anchors[${idx}].id`);

  const slot_type = asString(o.slot_type, `anchor "${id}".slot_type`);
  if (!SLOT_TYPES.has(slot_type)) {
    throw new EntryParseError(`anchor "${id}".slot_type "${slot_type}" is not object|agent|location|outcome`);
  }

  // v2 reset: a single immutable truth word (was the MadLib `mutations[]` set).
  const truth = asString(o.truth, `anchor "${id}".truth`);
  if (truth.trim() === '') {
    throw new EntryParseError(`anchor "${id}".truth must not be empty`);
  }

  const grounding = parseGrounding(o.grounding, id);

  if (typeof o.exposure_weight !== 'number') {
    throw new EntryParseError(`anchor "${id}".exposure_weight must be a number`);
  }

  // concept is optional; treat "" as absent (local-only anchor)
  const conceptRaw = o.concept;
  let concept: string | undefined;
  if (conceptRaw !== undefined && conceptRaw !== null && conceptRaw !== '') {
    concept = asString(conceptRaw, `anchor "${id}".concept`);
  }

  // lure is optional (Phase 4 — Question F): Quippy's escalatory wrong word. When set,
  // it must be a non-empty string DIFFERENT from the truth — a lure equal to the truth
  // is a content bug (Quippy would be offering the right answer, not lobbying). It is
  // never an AMBER answer, so it has no winnability/grounding implications.
  const lureRaw = o.lure;
  let lure: string | undefined;
  if (lureRaw !== undefined && lureRaw !== null && lureRaw !== '') {
    lure = asString(lureRaw, `anchor "${id}".lure`);
    if (lure.trim() === truth.trim()) {
      throw new EntryParseError(`anchor "${id}".lure must differ from truth (a lure is the WRONG escalatory word)`);
    }
  }

  return {
    id,
    slot_type: slot_type as SlotType,
    truth,
    grounding,
    ...(concept ? { concept } : {}),
    ...(lure ? { lure } : {}),
    exposure_weight: o.exposure_weight,
  };
}

/**
 * Parse one entry's raw markdown into an ScpFile, validating structure and the
 * single-file invariant that every ⟦id⟧ token resolves to a declared anchor
 * (technical_document.md §8 step 3, rule 1). Cross-file rules are not checked here.
 */
export function parseEntry(raw: string): ScpFile {
  const { yaml, body } = splitFrontmatter(raw);

  let fm: unknown;
  try {
    fm = parseYaml(yaml);
  } catch (e) {
    throw new EntryParseError(`invalid YAML frontmatter: ${(e as Error).message}`);
  }
  if (typeof fm !== 'object' || fm === null) {
    throw new EntryParseError('frontmatter did not parse to a mapping');
  }
  const o = fm as Record<string, unknown>;

  const rawAnchors = o.anchors;
  if (!Array.isArray(rawAnchors)) {
    throw new EntryParseError('field "anchors" must be a list');
  }
  const anchors = rawAnchors.map(parseAnchor);

  const seen = new Set<string>();
  for (const a of anchors) {
    if (seen.has(a.id)) {
      throw new EntryParseError(`duplicate anchor id "${a.id}"`);
    }
    seen.add(a.id);
  }

  const rawXrefs = o.xrefs ?? [];
  if (!Array.isArray(rawXrefs) || rawXrefs.some((x) => typeof x !== 'string')) {
    throw new EntryParseError('field "xrefs" must be an array of strings');
  }

  if (typeof o.entity_self !== 'boolean') {
    throw new EntryParseError('field "entity_self" must be a boolean');
  }

  // v3 (Phase 1): collections + the day cycle. `collection` defaults to 'inbound'
  // (the v2 corpus carries neither field); `day` is the 4 AM mount that delivers an
  // inbound file, defaulting to 1. The shelf's rules are structural:
  //  - a local file is IN THE CLEAR — zero anchors (that is its job as the
  //    grounding floor; a redacted shelf would re-gate the on-ramp);
  //  - a local file never carries `day` (it was always here).
  let collection: Collection | undefined;
  if (o.collection !== undefined && o.collection !== null) {
    const c = asString(o.collection, 'collection');
    if (c !== 'local' && c !== 'inbound') {
      throw new EntryParseError(`field "collection" "${c}" is not local|inbound`);
    }
    collection = c;
  }
  let day: number | undefined;
  if (o.day !== undefined && o.day !== null) {
    if (typeof o.day !== 'number' || !Number.isInteger(o.day) || o.day < 1) {
      throw new EntryParseError('field "day" must be a positive integer (the 4 AM mount that delivers this file)');
    }
    day = o.day;
  }
  if (collection === 'local') {
    if (day !== undefined) {
      throw new EntryParseError('a local (shelf) file must not carry "day" — the shelf was always here');
    }
    if (anchors.length > 0) {
      throw new EntryParseError(
        `a local (shelf) file must have zero anchors (found ${anchors.length}) — the shelf is in the clear`,
      );
    }
  }

  // Sealed sections (2026-12): `sealed: { "<## title>": <day> }`. Each key must be
  // the exact text of a `## ` heading in this body — a seal on a section that does
  // not exist would silently seal nothing — and each day a positive integer.
  let sealed: Record<string, number> | undefined;
  if (o.sealed !== undefined && o.sealed !== null) {
    if (typeof o.sealed !== 'object' || Array.isArray(o.sealed)) {
      throw new EntryParseError('field "sealed" must be a mapping of section title → day');
    }
    const headings = new Set(sectionTitles(body));
    sealed = {};
    for (const [title, d] of Object.entries(o.sealed as Record<string, unknown>)) {
      if (typeof d !== 'number' || !Number.isInteger(d) || d < 1) {
        throw new EntryParseError(`sealed["${title}"] must be a positive integer day`);
      }
      if (!headings.has(title)) {
        throw new EntryParseError(`sealed["${title}"] names no "## " section in the body`);
      }
      sealed[title] = d;
    }
  }

  // The class field (2026-12): the anchor whose word is the record's object class.
  let classAnchor: string | undefined;
  if (o.class_anchor !== undefined && o.class_anchor !== null) {
    classAnchor = asString(o.class_anchor, 'class_anchor');
    if (!seen.has(classAnchor)) {
      throw new EntryParseError(`class_anchor "${classAnchor}" is not a declared anchor id`);
    }
  }

  const file: ScpFile = {
    item: asString(o.item, 'item'),
    object_class: asString(o.object_class, 'object_class'),
    site: asString(o.site, 'site'),
    ...(collection ? { collection } : {}),
    ...(day !== undefined ? { day } : {}),
    anchors,
    xrefs: rawXrefs as string[],
    breach_effect: parseBreachEffect(o.breach_effect),
    entity_self: o.entity_self,
    ...(sealed ? { sealed } : {}),
    ...(classAnchor ? { class_anchor: classAnchor } : {}),
    body,
  };

  validateTokensResolve(file);
  return file;
}

/** The text of every `## ` heading in a body, in order (comments already stripped). */
export function sectionTitles(body: string): string[] {
  return body
    .split('\n')
    .filter((l) => l.startsWith('## '))
    .map((l) => l.slice(3).trim());
}

/** Rule 1: every ⟦id⟧ token in the body has a matching anchor in frontmatter. */
export function validateTokensResolve(file: ScpFile): void {
  const declared = new Set(file.anchors.map((a) => a.id));
  for (const m of file.body.matchAll(ANCHOR_TOKEN)) {
    const id = m[1].trim();
    if (!declared.has(id)) {
      throw new EntryParseError(`body token ⟦${id}⟧ has no matching anchor`, file.item);
    }
  }
}
