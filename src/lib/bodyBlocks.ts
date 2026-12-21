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
  | { kind: 'margin'; inlines: Inline[] } // a `> ` blockquote — a margin note (gutter)
  | { kind: 'callout'; callout: string; title: InlineRun[]; inlines: Inline[] } // `> [!type] title` — set-off record text
  | { kind: 'para'; inlines: Inline[] }
  | { kind: 'item'; marker: string; inlines: Inline[] }; // a `- ` / `1. ` list line

/** A block's content before styling: raw text pieces around slots and links. */
type Raw = { kind: 'text'; text: string } | { kind: 'anchor'; id: string } | { kind: 'wikilink'; target: string };

/** `- text` or `12. text` at a line start — a manifest/enumeration line of its own. */
// Two digits at most: a year that wraps to a line start ("each year since / 1969. Each…")
// is prose, not item 1969 (playtest 2026-12-21).
const LIST_LINE = /^(-|\d{1,2}\.)\s+(.*)$/;

function isHeaderLine(line: string): Block | null {
  if (line.startsWith('## ')) return { kind: 'h2', runs: inlineRuns(line.slice(3)) };
  if (line.startsWith('# ')) return { kind: 'h1', runs: inlineRuns(line.slice(2)) };
  if (/^\*\*Object Class:\*\*/.test(line)) return { kind: 'object-class', runs: inlineRuns(line) };
  return null;
}

/**
 * A `> ` blockquote is a MARGIN NOTE (Phase 3 — reset_amber_v2.md §2.2): Halloran's
 * marginalia render in an actual gutter, not inline. A blockquote that opens with an
 * Obsidian callout marker (`> [!quote]`, `> [!warning] Title`) is the RECORD's own text
 * set off from the prose — a quoted extract, an official notice — and stays in the main
 * column (playtest 2026-12-21: 302's 1961 inventory extract carried Halloran's name).
 * Slots and wikilinks work inside both. Returns the line's text after the `>`.
 */
function quoteLine(line: string): string | null {
  if (line === '>') return '';
  return line.startsWith('> ') ? line.slice(2) : null;
}

const CALLOUT = /^\[!([a-z]+)\]\s*/i;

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
  /** The open `>` block, if any: a margin note (callout null) or a callout. */
  let quote: { callout: string | null; title: string } | null = null;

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
    if (cur.length > 0 || quote?.title) {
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
      const last = blocks[blocks.length - 1];
      if (quote && quote.callout !== null) {
        const title = quote.title ? inlineRuns(quote.title) : [];
        blocks.push({ kind: 'callout', callout: quote.callout, title, inlines });
      } else if (quote && last?.kind === 'margin') {
        // Notes with only a blank line between them share one gutter card.
        last.inlines.push({ kind: 'runs', runs: [{ text: ' ', bold: false }] }, ...inlines);
      } else if (quote) {
        blocks.push({ kind: 'margin', inlines });
      } else if (inlines.length > 0) {
        blocks.push(marker !== null ? { kind: 'item', marker, inlines } : { kind: 'para', inlines });
      }
    }
    cur = [];
    marker = null;
    quote = null;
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
        const quoted = quoteLine(trimmed);
        if (quoted !== null) {
          const callout = CALLOUT.exec(quoted);
          if (!quote || callout) {
            flush();
            quote = { callout: callout ? callout[1].toLowerCase() : null, title: callout ? quoted.slice(callout[0].length) : '' };
          } else if (cur.length > 0) {
            pushText(' '); // the next line of the same note — a soft join
          }
          // Keep the space between a word and the slot or link that follows it.
          if (!callout) pushText(atLineEnd ? quoted : quoted + line.slice(line.trimEnd().length));
          continue;
        }
        if (quote) flush(); // the first unquoted line ends the note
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
