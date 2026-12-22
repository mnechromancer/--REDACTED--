<script lang="ts">
  // Renders one ScpFile in AMBER's terminal pane (re-frame §7.2): monochrome,
  // no GUI window chrome — a file listing under a clinical terminal, scaling to
  // long multi-section dossiers. v2 reset (decision D): no clearance gate — a file
  // is shown iff it is reachable in the citation graph (App passes only reachable
  // files). Slots render via SlotSpan; the in-flight citation commit lives in
  // AmberLookup, summoned by the terminal, not embedded per-slot.
  import type { ScpFile } from '../lib/corpus.ts';
  import { isReachable, makeRef, overlay, readableBody, classLabel } from '../lib/game.svelte.ts';
  import { openFile, log, captureSelection, xrefLinksOf, reveal, showField } from '../lib/ui.svelte.ts';
  import { parseBody } from '../lib/parseBody.ts';
  import { bodyBlocks, type Inline } from '../lib/bodyBlocks.ts';
  import type { InlineRun } from '../lib/inlineMarkdown.ts';
  import SlotSpan from './SlotSpan.svelte';
  import { notesOn } from '../lib/session.svelte.ts';

  let { file }: { file: ScpFile } = $props();

  // The forged-citation verb's raw material: the player SELECTS prose in this pane to
  // stake as grounding (design_note_forged_citations.md). On any selection change we
  // report the selected text + this file's id to the UI selection state IF the
  // selection lies inside this pane's body — so the citation buffer always knows which
  // record the span came from. The redaction bars render as █████, so a selection
  // dragged across a slot picks up no letters of the hidden word (it can't ground it).
  let bodyEl = $state<HTMLElement | null>(null);

  function onSelectionChange() {
    if (!bodyEl) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    // Only claim the selection if it is anchored within THIS pane's body.
    if (!bodyEl.contains(range.commonAncestorContainer)) return;
    const [lead, tail] = cutLetters(range);
    captureSelection(file.item, lead + sel.toString() + tail);
  }

  // A drag that starts or stops inside a word takes the whole word: new players staked
  // "ot may not be presumed" (2026-12-22).
  function cutLetters(range: Range): [string, string] {
    const letter = /[\p{L}\p{N}]/u;
    let lead = '';
    let tail = '';
    if (range.startContainer.nodeType === Node.TEXT_NODE) {
      const t = range.startContainer.textContent ?? '';
      let i = range.startOffset;
      if (letter.test(t[i] ?? '')) while (i > 0 && letter.test(t[i - 1])) lead = t[--i] + lead;
    }
    if (range.endContainer.nodeType === Node.TEXT_NODE) {
      const t = range.endContainer.textContent ?? '';
      let i = range.endOffset;
      if (letter.test(t[i - 1] ?? '')) while (i < t.length && letter.test(t[i])) tail += t[i++];
    }
    return [lead, tail];
  }

  // A record opens at its top. It used to open wherever the last one was scrolled to
  // (playtest 2026-12-21). Declared before the two effects below, which scroll on from it.
  $effect(() => {
    void file.item;
    const pane = bodyEl?.closest('.file-region');
    if (pane) pane.scrollTop = 0;
  });

  // `next`, j/k and a commit land on a field; if it is off the pane, bring it in.
  let shownToken = showField.token;
  $effect(() => {
    const { token, ref } = showField;
    if (token === shownToken || !bodyEl) return;
    shownToken = token;
    const slot = bodyEl.querySelector(`[data-ref="${ref}"]`);
    const pane = bodyEl.closest('.file-region');
    if (!slot || !pane) return;
    const r = slot.getBoundingClientRect();
    const p = pane.getBoundingClientRect();
    if (r.top < p.top || r.bottom > p.bottom) pane.scrollTop += r.top - p.top - p.height / 3;
  });

  // `xref <n>` opens a record AT the line it staked (playtest 2026-12-21: the log said
  // "on screen" while the line sat below the fold). Finds the staked text in the
  // rendered prose, scrolls it into view and marks it until another record opens.
  $effect(() => {
    const { token, item, text } = reveal;
    const el = bodyEl;
    const marks = typeof CSS !== 'undefined' && 'highlights' in CSS ? CSS.highlights : null;
    marks?.delete('cited');
    if (!token || !el || item !== file.item) return;
    const nodes: Text[] = [];
    let all = '';
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode as Text;
      if (n.parentElement?.closest('.link-no')) continue; // not record text
      nodes.push(n);
      all += n.data;
    }
    const want = text.replace(/^(-|\d+\.)\s+/, ''); // the pane draws a list marker of its own
    const from = all.indexOf(want);
    if (from === -1) return;
    const range = document.createRange();
    let at = 0;
    for (const n of nodes) {
      const end = at + n.data.length;
      if (from >= at && from < end) range.setStart(n, from - at);
      if (from + want.length > at && from + want.length <= end) {
        range.setEnd(n, from + want.length - at);
        break;
      }
      at = end;
    }
    const pane = el.closest('.file-region');
    if (pane) {
      const r = range.getBoundingClientRect();
      const p = pane.getBoundingClientRect();
      if (r.top < p.top || r.bottom > p.bottom) pane.scrollTop += r.top - p.top - p.height / 3;
    }
    marks?.set('cited', new Highlight(range));
  });

  // A wikilink is the traversal verb: clicking a cross-reference opens that record
  // (if it's reachable in the citation graph). This is "follow the link, find the
  // word" made clickable — and it pairs with the forged-citation mechanic
  // (design_note_forged_citations.md): click through, read, cite back.
  function followLink(target: string) {
    if (!isReachable(target)) {
      log(`${target} — NOT IN ARCHIVE. no consignment has delivered this holding.`, 'reject');
      return;
    }
    openFile(target);
  }

  const accessible = $derived(isReachable(file.item));

  // The scratchpad lines written on this record (sprint A): pencilled under the
  // header until 16:00 takes them. Shown so the loss is seen — nothing new is kept.
  const pencilled = $derived(notesOn(file.item));

  // Cross-file propagation pulse: flash when a slot here changes because a linked
  // slot elsewhere was edited, so the ripple is visible where it lands.
  const propagatedCount = $derived(
    file.anchors.filter((a) => overlay[makeRef(file.item, a.id)]?.source === 'propagated').length,
  );
  let pulsing = $state(false);
  let prevCount = -1;
  $effect(() => {
    const count = propagatedCount;
    if (prevCount >= 0 && count > prevCount) {
      pulsing = true;
      const t = setTimeout(() => (pulsing = false), 800);
      prevCount = count;
      return () => clearTimeout(t);
    }
    prevCount = count;
  });

  const blocks = $derived(accessible ? bodyBlocks(parseBody(readableBody(file))) : []);

  // A margin note stands BESIDE the prose that follows it, not in a row of its own.
  // Each note used to hold one grid row: a long note beside a short paragraph pushed
  // the rest of the record below it, and on the day-1 self-file (one line of header,
  // one long note, everything else sealed) the first screen was a callout beside
  // empty space with the sealed bars out of sight (playtest 2026-12 — it read as
  // broken, not withheld). A note now spans the rows of every main block up to the
  // next note, so the record reads on down the left while the note runs alongside.
  const noteSpan = $derived.by(() => {
    const spans = new Map<number, number>();
    blocks.forEach((b, i) => {
      if (b.kind !== 'margin') return;
      let n = 1; // the row it shares with the block before it
      for (let j = i + 1; j < blocks.length && blocks[j].kind !== 'margin'; j++) n++;
      spans.set(i, n);
    });
    return spans;
  });

  // A record with no marginalia gives the gutter back to the prose (playtest 2026-12:
  // the body held to half the pane beside an empty reserved margin).
  const hasMargin = $derived(blocks.some((b) => b.kind === 'margin'));

  // Number each cross-reference the way `open <n>` expects (body order, de-duplicated),
  // so the prose shows "[2] SCP-41B-005" and the keyboard player types `open 2`. This is
  // what makes AMBER followable without a mouse (the playtest fix). Clicking still works.
  const linkNo = $derived.by(() => {
    const map = new Map<string, number>();
    xrefLinksOf(file.item).forEach((t, i) => map.set(t, i + 1));
    return map;
  });
</script>

<svelte:document onselectionchange={onSelectionChange} />

<section class="file-pane crt-scan" class:locked={!accessible} class:pulsing>
  <!-- A Foundation dossier header block, not a shell path line: item # / class / site
       boxed, the way the paperwork reads (reset_amber_v2.md §2.2). -->
  <!-- v3 (Phase 2): the shelf is not a dossier. A local file is one of the station's
       own reference volumes — no object class, no sender site; it announces itself as
       the shelf so the collection split is legible at a glance. -->
  <div class="pane-head">
    {#if (file.collection ?? 'inbound') === 'local'}
      <span class="doc-tag">REF</span><span class="item">{file.item}</span>
      <span class="meta">REFERENCE VOLUME · LOCAL SHELF</span>
      <span class="site">{file.site}</span>
    {:else}
      <span class="doc-tag">RECORD</span><span class="item">{file.item}</span>
      <span class="meta">CLASS {classLabel(file)}{#if file.entity_self} · SELF-FILE{/if}</span>
      <span class="site">{file.site}</span>
    {/if}
    {#if pulsing}<span class="ripple-tag" aria-hidden="true">◂ XREF UPDATED</span>{/if}
  </div>

  {#if accessible && pencilled.length}
    <aside class="pencil" aria-label="your notes on this record — destroyed at 16:00">
      <span class="pencil-tag">✎ WORKING ANNOTATION · {pencilled.length} line(s) · cancels 1600</span>
      {#each pencilled as n, i (i)}<p class="pencil-line">{n}</p>{/each}
    </aside>
  {/if}

  {#if !accessible}
    <div class="lockout">
      <p>&gt; NOT YET REACHABLE</p>
      <p class="detail">no consignment has delivered this holding — it may arrive with a later mount.</p>
    </div>
  {:else}
    <!-- Two columns: the record body, and a margin gutter where the post's marginalia
         render (a `> ` blockquote in the source; a `> [!type]` callout is the record's own
         text and stays in the main column). Margin notes sit in the gutter in
         document flow order, not inline (the Phase-2 visual miss, now fixed). -->
    {#snippet styled(runs: InlineRun[])}{#each runs as r, k (k)}{#if r.bold && r.italic}<strong><em>{r.text}</em></strong>{:else if r.bold}<strong>{r.text}</strong>{:else if r.italic}<em>{r.text}</em>{:else}{r.text}{/if}{/each}{/snippet}
    {#snippet inline(inlines: Inline[])}{#each inlines as inl, j (j)}{#if inl.kind === 'anchor'}<SlotSpan
          ref={makeRef(file.item, inl.id)}
        />{:else if inl.kind === 'wikilink'}<button
          type="button"
          class="wikilink"
          title="open {inl.target} — or type: open {linkNo.get(inl.target)}"
          onclick={() => followLink(inl.target)}
          ><span class="link-no" aria-hidden="true">{linkNo.get(inl.target)}</span>{inl.target}</button
        >{:else}{@render styled(inl.runs)}{/if}{/each}{/snippet}
    <article class="body" class:no-gutter={!hasMargin} bind:this={bodyEl}>
      {#each blocks as block, i (i)}
        {#if block.kind === 'h1'}
          <h1 class="col-main">{@render styled(block.runs)}</h1>
        {:else if block.kind === 'h2'}
          <h2 class="col-main">{@render styled(block.runs)}</h2>
        {:else if block.kind === 'object-class'}
          <p class="object-class col-main">{@render styled(block.runs)}</p>
        {:else if block.kind === 'margin'}
          <aside class="margin-note col-gutter" style="grid-row: span {noteSpan.get(i) ?? 1}" aria-label="archivist margin note">{@render inline(block.inlines)}</aside>
        {:else if block.kind === 'callout'}
          <div class="col-main callout" class:notice={block.callout !== 'quote'}>
            {#if block.title.length}<strong class="callout-title">{@render styled(block.title)}</strong>{/if}
            {@render inline(block.inlines)}
          </div>
        {:else if block.kind === 'item'}
          <p class="col-main item"><span class="item-marker">{block.marker === '-' ? '–' : block.marker}</span>{' '}<span class="item-text">{@render inline(block.inlines)}</span></p>
        {:else}
          <p class="col-main">{@render inline(block.inlines)}</p>
        {/if}
      {/each}
    </article>
  {/if}
</section>

<style>
  .file-pane {
    border: 1px solid var(--amber-edge);
    border-left: 2px solid var(--amber-edge-bright);
    background: var(--amber-bg-raised);
    color: var(--amber-fg-dim);
    font-family: var(--amber-font);
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .file-pane.pulsing {
    border-left-color: var(--slot-propagated-fg, #3dd6c4);
    box-shadow: -2px 0 0 0 var(--slot-propagated-fg, #3dd6c4), 0 0 18px rgba(61, 214, 196, 0.18);
    animation: pane-pulse 0.8s ease-out;
  }
  @keyframes pane-pulse { 0% { opacity: 0.5; } 20% { opacity: 1; } 100% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .file-pane.pulsing { animation: none; } }

  /* A boxed Foundation dossier header — item # / class / site, an institutional banner. */
  /* Pencil, not print: the operator's own hand on the station's paper. Dashed and
     dim so it never reads as part of the record. */
  .pencil {
    margin: 0.35rem 0 0.2rem;
    padding: 0.3rem 0.6rem;
    border: 1px dashed var(--amber-edge-bright, #6a5220);
    color: var(--amber-fg-dim, #8a6a2c);
    font-size: 0.92em;
    user-select: none; /* a note is not record text: it cannot be staked */
  }
  .pencil-tag { display: block; font-size: 0.8em; letter-spacing: 0.08em; color: var(--amber-fg-faint, #5a4720); }
  .pencil-line { margin: 0.1rem 0 0; font-style: italic; }
  .pencil-line::before { content: '✎ '; font-style: normal; }
  .pane-head {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    padding: 0.45rem 0.7rem;
    background: var(--amber-bg-sunken);
    border-bottom: 1px solid var(--amber-edge);
    font-size: 0.85rem;
    letter-spacing: 0.06em;
  }
  .pane-head .doc-tag {
    color: var(--amber-bg);
    background: var(--amber-fg-dim);
    padding: 0 0.4ch;
    font-size: 0.78rem;
    letter-spacing: 0.12em;
  }
  .pane-head .item { color: var(--amber-fg); font-weight: 700; letter-spacing: 0.06em; }
  .pane-head .meta { color: var(--amber-fg-dim); text-transform: uppercase; font-size: 0.78rem; }
  .pane-head .site { color: var(--amber-fg-faint); text-transform: uppercase; font-size: 0.78rem; }
  .ripple-tag {
    margin-left: auto;
    color: var(--slot-propagated-fg, #3dd6c4);
    font-size: 0.78rem;
    letter-spacing: 0.06em;
  }

  /* The record body: prose in the main column, marginalia in a right margin — a note
     in the post's hand set in the page edge, aligned to where it falls in the flow.
     `align-items: start` keeps each gutter note pinned to the top of its grid row
     (beside the passage it annotates), not stretched or vertically centred. */
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 13rem;
    column-gap: 1.4rem;
    align-items: start;
    padding: 0.95rem 1.2rem 1.1rem;
    line-height: 1.7;
    color: var(--amber-fg);
    font-size: 1.2rem;
  }
  .body.no-gutter { grid-template-columns: minmax(0, 1fr); column-gap: 0; }
  .col-main { grid-column: 1; }
  .col-gutter { grid-column: 2; }
  @media (max-width: 58rem) {
    /* Narrow screens: the margin collapses, the note drops inline under its passage. */
    .body { grid-template-columns: 1fr; column-gap: 0; }
    .col-gutter { grid-column: 1; grid-row: auto !important; } /* one column: no spanning */
  }

  .body h1 {
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--amber-fg);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    margin: 0 0 0.8rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--amber-edge);
  }
  .body h2 {
    font-size: 0.9rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--amber-fg-dim);
    margin: 1.2rem 0 0.45rem;
  }
  .body h2::before { content: '§ '; color: var(--amber-fg-faint); }
  .body p { margin: 0 0 0.65rem; }
  /* A list line (`- ` / `1. `): a hanging marker, tighter than a paragraph so a
     manifest reads as one list. The marker is real text (it is in the selection). */
  .body p.item { display: flex; gap: 0.6ch; margin: 0 0 0.2rem; padding-left: 1ch; }
  .body p.item .item-marker { flex: none; color: var(--amber-fg-dim); }
  .body p.item .item-text { min-width: 0; }
  .body p.item + :not(.item) { margin-top: 0.65rem; }
  .body em { font-style: italic; }
  .body p.object-class { color: var(--amber-fg-dim); font-size: 1rem; margin-bottom: 0.9rem; }

  /* The record's own text, set off: a quoted extract, or an official notice (boxed). */
  .callout {
    margin: 0.2rem 0 0.9rem;
    padding: 0.1rem 0 0.1rem 1.1rem;
    border-left: 3px double var(--amber-edge-bright);
  }
  .callout.notice { padding: 0.55rem 0.9rem; border: 1px solid var(--amber-edge-bright); }
  .callout-title { display: block; margin-bottom: 0.3rem; }
  /* The span `xref <n>` just staked, marked where it stands (CSS highlight, no DOM edit). */
  :global(::highlight(cited)) { background-color: var(--amber-edge-bright, #6a5220); color: #ffd27a; }

  /* Marginalia: a note in the post's hand, set in the right margin beside the passage
     it annotates. Read horizontally (rotation read as clunky); marked off as a hand
     annotation by a tab label and a left rule, smaller and dimmer than the record so it
     reads as commentary ON the page, not part of it. Fully visible — no clipping. */
  .margin-note {
    align-self: start;
    margin: 0.1rem 0 0.7rem;
    padding: 0.05rem 0 0.15rem 0.6rem;
    border-left: 2px solid var(--amber-edge-bright);
    color: var(--amber-fg-dim);
    font-size: 0.9rem;
    line-height: 1.5;
    font-style: italic;
  }
  .margin-note::before {
    content: "R. HALLORAN — MARGIN";
    display: block;
    font-style: normal;
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    color: var(--amber-fg-faint);
    margin-bottom: 0.35rem;
  }
  /* Narrow screens: the note drops inline under its passage, a touch more set-off. */
  @media (max-width: 58rem) {
    .margin-note {
      margin: 0.2rem 0 0.8rem;
      padding: 0.4rem 0.6rem;
      background: var(--amber-bg-sunken);
    }
  }

  /* Cross-references as bracketed see-also tokens, terminal idiom. Clickable:
     following one opens that record (the traversal verb). */
  .wikilink {
    font: inherit;
    background: none;
    border: none;
    padding: 0;
    color: var(--amber-fg);
    border-bottom: 1px dotted var(--amber-edge-bright);
    cursor: pointer;
  }
  .wikilink::before { content: '['; color: var(--amber-fg-faint); }
  .wikilink::after { content: ']'; color: var(--amber-fg-faint); }
  .wikilink:hover { color: #ffd27a; border-bottom-color: var(--amber-fg); }
  /* The reference number: how the keyboard player addresses this link (`open <n>`). */
  .link-no {
    /* a keyboard affordance, not record text: keep it out of staked selections */
    user-select: none;
    -webkit-user-select: none;
    display: inline-block;
    margin-right: 0.4ch;
    padding: 0 0.35ch;
    background: var(--amber-edge, #3a2c12);
    color: var(--amber-fg, #e8b24d);
    border-radius: 1px;
    font-size: 0.82em;
  }
  .wikilink:hover .link-no { background: var(--amber-edge-bright, #6a5220); color: #ffd27a; }

  .lockout { padding: 1.1rem 0.9rem; color: var(--amber-red); }
  .lockout p { margin: 0.15rem 0; letter-spacing: 0.04em; }
  .lockout .detail { color: var(--amber-fg-dim); font-size: 0.9rem; }
</style>
