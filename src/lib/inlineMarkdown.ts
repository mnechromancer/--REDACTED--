// Inline styling for entry-body prose. The vault entries are full Foundation
// pages; parseBody extracts ⟦slots⟧ and [[wikilinks]], and bodyBlocks groups the
// rest into header/paragraph/list blocks. Within prose, `**bold**` and `*italic*`
// are the only inline markup, handled here.
//
// A marker pair may OPEN in one text piece and CLOSE in another (playtest 2026-12):
// a slot or wikilink can sit inside the styled run (`**⟦a1⟧, E., Dr.**`,
// `*promoted to catalogue work, ⟦a2⟧*`), and a run can wrap across a source line.
// So styling is a small state machine carried across the pieces of one block,
// not a per-line regex — the per-line form left those markers on screen as
// literal asterisks.

/** One styled inline run within a line. `italic` is present only when true. */
export interface InlineRun {
  text: string;
  bold: boolean;
  italic?: boolean;
}

/** Which marker kinds pair up across a block's text (an unpaired kind stays literal). */
export interface MarkerPlan {
  bold: boolean;
  italic: boolean;
}

/** The open/closed styling carried from one text piece of a block to the next. */
export interface StyleState {
  bold: boolean;
  italic: boolean;
}

const MARKER = /\*\*|\*/g;

/**
 * Decide, over ALL the text of one block, which markers are markup: `**` toggles
 * bold iff the block holds an even number of them, and a lone `*` toggles italic
 * iff the block holds an even number of those. An odd count means a stray
 * asterisk — that kind stays literal for the whole block rather than styling
 * everything after it.
 */
export function markerPlan(texts: readonly string[]): MarkerPlan {
  let bold = 0;
  let italic = 0;
  for (const t of texts) {
    for (const m of t.matchAll(MARKER)) {
      if (m[0] === '**') bold++;
      else italic++;
    }
  }
  return { bold: bold > 0 && bold % 2 === 0, italic: italic > 0 && italic % 2 === 0 };
}

/**
 * Split one text piece into styled runs, toggling `state` at each planned marker.
 * `state` is mutated so the next piece of the same block continues the styling.
 * Empty runs are dropped.
 */
export function styledRuns(text: string, state: StyleState, plan: MarkerPlan): InlineRun[] {
  const runs: InlineRun[] = [];
  let buf = '';
  const emit = () => {
    if (!buf) return;
    const run: InlineRun = { text: buf, bold: state.bold };
    if (state.italic) run.italic = true;
    runs.push(run);
    buf = '';
  };
  let cursor = 0;
  for (const m of text.matchAll(MARKER)) {
    buf += text.slice(cursor, m.index);
    cursor = m.index! + m[0].length;
    if (m[0] === '**' && plan.bold) {
      emit();
      state.bold = !state.bold;
    } else if (m[0] === '*' && plan.italic) {
      emit();
      state.italic = !state.italic;
    } else {
      buf += m[0]; // unpaired — literal
    }
  }
  buf += text.slice(cursor);
  emit();
  return runs;
}

/** Style a self-contained line (a header, a margin note). Unmatched markers stay literal. */
export function inlineRuns(line: string): InlineRun[] {
  const runs = styledRuns(line, { bold: false, italic: false }, markerPlan([line]));
  return runs.length > 0 ? runs : [{ text: line, bold: false }];
}

/**
 * The same text with its markup removed — what the pane shows, as a plain string
 * (renderedText's substrate for the concordance and `diff`, which must list what is
 * on screen, not the source's asterisks and pound signs). Markers pair per
 * PARAGRAPH (blank-line separated), matching bodyBlocks; header/margin/list line
 * prefixes are dropped per line. Line count and order are preserved.
 */
export function plainText(text: string): string {
  return text
    .split(/(\n[ \t]*\n)/)
    .map((para, i) => {
      if (i % 2 === 1) return para; // the blank-line separator itself
      const plan = markerPlan([para]);
      const stripped = para.replace(MARKER, (m) => ((m === '**' ? plan.bold : plan.italic) ? '' : m));
      return stripped
        .split('\n')
        .map((line) => line.replace(/^\s*(?:#{1,6}|>)\s+(?:\[![a-z]+\]\s*)?/i, ''))
        .join('\n');
    })
    .join('');
}
