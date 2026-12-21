// Group parseBody's flat segment stream into renderable blocks. The vault body is
// a full Foundation page — `# Item #:` title, `**Object Class:**`, `##` section
// headers, blank-line-separated paragraphs — interleaved with inline ⟦slots⟧ and
// [[wikilinks]]. parseBody yields those as a flat ordered list; this turns that
// list into block-level structure (headers as their own blocks; prose grouped
// into paragraphs) while keeping slots/wikilinks INLINE inside their paragraph,
// so a slot mid-sentence does not break onto its own line.

import type { BodySegment } from './parseBody.ts';
import { inlineRuns, markerPlan, styledRuns, type InlineRun } from './inlineMarkdown.ts';

/** An inline piece within a paragraph block. */
export type Inline =
  | { kind: 'runs'; runs: InlineRun[] } // styled text (handles **bold** / *italic*)
  | { kind: 'anchor'; id: string }
  | { kind: 'wikilink'; target: string };

/** One block of the rendered body. */
export type Block =
  | { kind: 'h1'; runs: InlineRun[] }
  | { kind: 'h2'; runs: InlineRun[] }
  | { kind: 'object-class'; runs: InlineRun[] }
  | { kind: 'margin'; runs: InlineRun[] } // a `> ` blockquote — a margin note (gutter)
  | { kind: 'para'; inlines: Inline[] }
  | { kind: 'item'; marker: string; inlines: Inline[] }; // a `- ` / `1. ` list line

/** A block's content before styling: raw text pieces around slots and links. */
type Raw = { kind: 'text'; text: string } | { kind: 'anchor'; id: string } | { kind: 'wikilink'; target: string };

/** `- text` or `12. text` at a line start — a manifest/enumeration line of its own. */
const LIST_LINE = /^(-|\d+\.)\s+(.*)$/;

function isHeaderLine(line: string): Block | null {
  if (line.startsWith('## ')) return { kind: 'h2', runs: inlineRuns(line.slice(3)) };
  if (line.startsWith('# ')) return { kind: 'h1', runs: inlineRuns(line.slice(2)) };
  if (/^\*\*Object Class:\*\*/.test(line)) return { kind: 'object-class', runs: inlineRuns(line) };
  return null;
}

/**
 * A `> ` blockquote line is a MARGIN NOTE (Phase 3 — reset_amber_v2.md §2.2): the
 * post's marginalia render in an actual gutter, not inline. Handled before plain prose
 * so the marker is consumed. Slots/wikilinks inside a margin note are not supported
 * (marginalia are commentary, not redacted record fields); the line is styled text.
 */
function isMarginLine(line: string): Block | null {
  // An Obsidian callout marker (`> [!warning] Title`) is authoring chrome, not text.
  if (line.startsWith('> ')) return { kind: 'margin', runs: inlineRuns(line.slice(2).replace(/^\[![a-z]+\]\s*/i, '')) };
  if (line === '>') return { kind: 'margin', runs: [] };
  return null;
}

/**
 * Build block structure from the flat segment list. Text segments are split on
 * newlines: a header line flushes the open block and emits a header; a blank line
 * flushes; a list line (`- ` / `1. `) flushes and opens an item block of its own
 * (playtest 2026-12: a manifest's items ran together as one paragraph with their
 * dashes showing); other lines append to the open block. Anchor and wikilink
 * segments append inline to whatever block is open (starting one if needed), so
 * they never leave their sentence.
 *
 * Whitespace is real text (same playtest): the space between a word and the slot
 * beside it used to be trimmed away and faked back with CSS margin, so a selection
 * dragged across a restored field read "filed intriplicate" — and a citation is its
 * selected text. Only a block's outer edges and true line edges are trimmed now.
 *
 * Styling is applied per BLOCK at flush (inlineMarkdown.ts): a `**`/`*` pair may
 * open in one text piece and close in another, across a slot or a wrapped line.
 */
export function bodyBlocks(segments: BodySegment[]): Block[] {
  const blocks: Block[] = [];
  let cur: Raw[] = [];
  let marker: string | null = null;

  const pushText = (text: string) => {
    if (!text) return;
    const last = cur[cur.length - 1];
    // Never stack two joins: "word\n" + slot + "\nword" must not double a space.
    if (text === ' ' && last && last.kind === 'text' && /\s$/.test(last.text)) return;
    cur.push({ kind: 'text', text });
  };

  const flush = () => {
    // Trim the block's outer edges only.
    while (cur.length > 0) {
      const first = cur[0];
      if (first.kind !== 'text') break;
      first.text = first.text.trimStart();
      if (first.text) break;
      cur.shift();
    }
    while (cur.length > 0) {
      const last = cur[cur.length - 1];
      if (last.kind !== 'text') break;
      last.text = last.text.trimEnd();
      if (last.text) break;
      cur.pop();
    }
    if (cur.length > 0) {
      const plan = markerPlan(cur.flatMap((r) => (r.kind === 'text' ? [r.text] : [])));
      const state = { bold: false, italic: false };
      const inlines: Inline[] = [];
      for (const r of cur) {
        if (r.kind !== 'text') {
          inlines.push(r);
          continue;
        }
        const runs = styledRuns(r.text, state, plan);
        if (runs.length > 0) inlines.push({ kind: 'runs', runs });
      }
      if (inlines.length > 0) {
        blocks.push(marker !== null ? { kind: 'item', marker, inlines } : { kind: 'para', inlines });
      }
    }
    cur = [];
    marker = null;
  };

  segments.forEach((seg, s) => {
    if (seg.kind === 'anchor') {
      cur.push({ kind: 'anchor', id: seg.id });
      return;
    }
    if (seg.kind === 'wikilink') {
      cur.push({ kind: 'wikilink', target: seg.target });
      return;
    }

    // Text segment: walk its lines, honoring headers, list lines and blank-line breaks.
    const lines = seg.text.split('\n');
    const lastLine = lines.length - 1;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      // lines[0] of a later segment continues the line a slot/link sits on; the
      // last line of an earlier segment runs on into the next slot/link.
      const atLineStart = i > 0 || s === 0;
      const atLineEnd = i < lastLine || s === segments.length - 1;

      if (trimmed === '') {
        // A blank line is one with a newline on BOTH sides. An empty first/last
        // piece only means the segment starts/ends at a line break beside a slot.
        if (i > 0 && i < lastLine) flush();
        else if (i > 0 && cur.length > 0) pushText(' '); // "word\n⟦slot⟧" — soft join
        else if (line !== '' && cur.length > 0) pushText(' '); // bare spaces between two slots
        continue;
      }

      if (atLineStart) {
        const header = isHeaderLine(trimmed);
        if (header) {
          flush();
          blocks.push(header);
          continue;
        }
        const margin = isMarginLine(trimmed);
        if (margin) {
          flush();
          // Merge a run of consecutive `>` lines into one margin note (one gutter card).
          const last = blocks[blocks.length - 1];
          if (last && last.kind === 'margin' && margin.kind === 'margin') {
            last.runs.push({ text: ' ', bold: false }, ...margin.runs);
          } else {
            blocks.push(margin);
          }
          continue;
        }
        const item = LIST_LINE.exec(trimmed);
        if (item) {
          flush();
          marker = item[1];
          pushText(atLineEnd ? item[2] : item[2] + line.slice(line.trimEnd().length));
          continue;
        }
      }

      // A newline inside a text segment is a soft join: mid-paragraph newlines (the
      // body wraps prose at ~95 cols) collapse to a single space.
      if (i > 0 && cur.length > 0) pushText(' ');
      let text = line;
      if (atLineStart) text = text.trimStart();
      if (atLineEnd) text = text.trimEnd();
      pushText(text);
    }
  });
  flush();
  return blocks;
}
