// Block grouping and inline styling of a record body (the 2026-12 blind playtest
// fixes): whitespace beside a slot is real text, a styled run may cross a slot or a
// wrapped line, list lines are blocks of their own, and the plain text the
// concordance and `diff` read carries no markup.

import { describe, it, expect } from 'vitest';
import { parseBody } from '../parseBody.ts';
import { bodyBlocks, type Block, type Inline } from '../bodyBlocks.ts';
import { inlineRuns, plainText } from '../inlineMarkdown.ts';

const blocksOf = (body: string): Block[] => bodyBlocks(parseBody(body));

/** A block's content as the player would select it: slots as ▮, links as their target. */
function textOf(inlines: Inline[]): string {
  return inlines
    .map((inl) => (inl.kind === 'anchor' ? '▮' : inl.kind === 'wikilink' ? inl.target : inl.runs.map((r) => r.text).join('')))
    .join('');
}

describe('bodyBlocks — whitespace beside a slot is text', () => {
  it('keeps the space on both sides of a mid-sentence slot', () => {
    const [b] = blocksOf('filed in ⟦a1⟧ and held.');
    expect(b.kind).toBe('para');
    if (b.kind === 'para') expect(textOf(b.inlines)).toBe('filed in ▮ and held.');
  });

  it('joins a slot at a line edge with one space, in the same paragraph', () => {
    const blocks = blocksOf('moved to\n⟦a1⟧\nboxes moved up two');
    expect(blocks).toHaveLength(1);
    const b = blocks[0];
    if (b.kind === 'para') expect(textOf(b.inlines)).toBe('moved to ▮ boxes moved up two');
  });

  it('still breaks paragraphs on a blank line after a slot', () => {
    const blocks = blocksOf('class: ⟦a1⟧\n\nnext paragraph');
    expect(blocks.map((b) => b.kind)).toEqual(['para', 'para']);
  });

  it('trims only the outer edges of a block', () => {
    const [b] = blocksOf('  lead and trail  \n');
    if (b.kind === 'para') expect(textOf(b.inlines)).toBe('lead and trail');
  });
});

describe('bodyBlocks — styling crosses slots and wrapped lines', () => {
  it('bolds on both sides of a slot inside one ** pair, with no literal asterisks', () => {
    const [b] = blocksOf('**⟦a1⟧, E., Dr. — Records Officer.** Author of the practice.');
    expect(b.kind).toBe('para');
    if (b.kind !== 'para') return;
    expect(textOf(b.inlines)).toBe('▮, E., Dr. — Records Officer. Author of the practice.');
    const runs = b.inlines.flatMap((i) => (i.kind === 'runs' ? i.runs : []));
    expect(runs[0]).toEqual({ text: ', E., Dr. — Records Officer.', bold: true });
    expect(runs[1]).toEqual({ text: ' Author of the practice.', bold: false });
  });

  it('italicises across a slot', () => {
    const [b] = blocksOf('listed as *promoted to catalogue work, ⟦a2⟧* — the deepest gallery');
    if (b.kind !== 'para') throw new Error('expected a paragraph');
    const runs = b.inlines.flatMap((i) => (i.kind === 'runs' ? i.runs : []));
    expect(runs.find((r) => r.italic)?.text).toBe('promoted to catalogue work, ');
    expect(textOf(b.inlines)).not.toContain('*');
  });

  it('carries a bold run across a wrapped source line', () => {
    const [b] = blocksOf('**Staff directory · held for routing\nto the annex · 1968**');
    if (b.kind !== 'para') throw new Error('expected a paragraph');
    const runs = b.inlines.flatMap((i) => (i.kind === 'runs' ? i.runs : []));
    expect(runs.every((r) => r.bold)).toBe(true);
    expect(textOf(b.inlines)).toBe('Staff directory · held for routing to the annex · 1968');
  });

  it('leaves an unpaired marker literal instead of styling the rest of the block', () => {
    expect(inlineRuns('a stray * stays')).toEqual([{ text: 'a stray * stays', bold: false }]);
    expect(inlineRuns('**open only')).toEqual([{ text: '**open only', bold: false }]);
  });
});

describe('bodyBlocks — list lines', () => {
  it('gives each `- ` line its own item block, after the paragraph that introduces it', () => {
    const blocks = blocksOf('**4. MANIFEST:**\n- SCP-41B-102 — memorandum\n- SCP-41B-000 — *(title withheld)*\n\nnext');
    expect(blocks.map((b) => b.kind)).toEqual(['para', 'item', 'item', 'para']);
    const item = blocks[2];
    if (item.kind === 'item') {
      expect(item.marker).toBe('-');
      expect(textOf(item.inlines)).toBe('SCP-41B-000 — (title withheld)');
    }
  });

  it('keeps a numbered line and its wrapped continuation together, slot included', () => {
    const blocks = blocksOf('1. The lowest level, ⟦a1⟧, is sealed\n   at conversion.\n2. Second.');
    expect(blocks.map((b) => b.kind)).toEqual(['item', 'item']);
    const first = blocks[0];
    if (first.kind === 'item') {
      expect(first.marker).toBe('1.');
      expect(textOf(first.inlines)).toBe('The lowest level, ▮, is sealed at conversion.');
    }
  });

  it('does not mistake a bold numbered form field for a list line', () => {
    expect(blocksOf('**1. ORIGINATING SITE:** Site-41B')[0].kind).toBe('para');
  });
});

describe('plainText — what the concordance and diff read', () => {
  it('drops header marks, bold and italic, keeping the line count', () => {
    const src = '# Title\n\n## Euclid\n\n**Euclid** — *held* under review.\n> a margin note';
    const out = plainText(src);
    expect(out).toBe('Title\n\nEuclid\n\nEuclid — held under review.\na margin note');
    expect(out.split('\n')).toHaveLength(src.split('\n').length);
  });

  it('pairs markers per paragraph, so a stray asterisk does not unbalance the next', () => {
    expect(plainText('footnote * here\n\n**bold** stays clean')).toBe('footnote * here\n\nbold stays clean');
  });
});
