<script lang="ts">
  // AMBER's manual-unredaction tooling — the FORGED-CITATION verb as UI (Phase 3,
  // design_note_forged_citations.md; reworked for the citation-workspace redesign,
  // playtest 2026-07-06). AMBER no longer surfaces where the word lives; the player
  // FINDS it. The verb is now two independent steps:
  //   1. FORGE — read a reachable record, SELECT the span where a word stands, and
  //      forge a citation from it. Forging is TARGET-FREE: it stakes into the global
  //      workspace, not a per-slot buffer, so browsing documents never steals it.
  //   2. PREPARE → INITIATE — pin the field you mean to restore (`prepare.ref`),
  //      select which workspace citations ground it, type the word, and commit.
  //      The prepared field is PINNED against browse-retargeting: opening other
  //      records to hunt for evidence cannot move or clear it.
  // COMMIT (initiate) is where AMBER adjudicates: a selected span grounds iff its
  // file is reachable AND the span literally carries the word. Inference slots count
  // distinct grounding spans among the SELECTED citations to a visible threshold
  // (decision A). A grounded initiate prints accept (via=amber, +0 exposure); an
  // ungrounded/wrong one prints a terse reject and writes nothing — prepare stays
  // active so the player can fix their case. Quippy's one-click panel bypasses all
  // of it.
  import { tick as nextTick, untrack } from 'svelte';
  import {
    corpus,
    anchorOf,
    resolveSlot,
    insert,
    isReachable,
    quippyTouched,
    isUngroundable,
    corroborates,
    commitWithCitations,
    endState,
    spanContainsWord,
    splitRef,
    type CommitReason,
  } from '../lib/game.svelte.ts';
  import {
    ui,
    log,
    spanLabel,
    currentSelection,
    forgeCitation,
    workspace,
    removeCitation,
    prepare,
    wordBox,
    beginPrepare,
    prepareRefusal,
    markUsed,
    deskClear,
    redactedSpansOf,
    focusSpan,
    cancelPrepare,
    selectedCitations,
    toggleSelected,
    noteHonestCommit,
    noteRefusal,
    clearRefusals,
    consignmentComplete,
    focusWord,
    isCiteTail,
    spend,
    announceClock,
    AFTER_HOURS,
    bringIntoView,
    openFile,
    nudge,
    summonQuippy,
  } from '../lib/ui.svelte.ts';
  import { logPropagation } from '../lib/ripples.svelte.ts';
  import { session } from '../lib/session.svelte.ts';
  import { REFUSAL_MIN, shiftOver } from '../lib/clock.ts';
  import { quippyGhost } from '../lib/quippy.svelte.ts';

  // A command typed into the WORD box is run as one (see `initiate`).
  let {
    isCommand,
    runCommand,
    onLeaveWord,
  }: {
    isCommand: (line: string) => boolean;
    runCommand: (line: string) => void;
    /** ESC in the WORD box: the keyboard goes back to the command line */
    onLeaveWord: () => void;
  } = $props();

  let wordHasKeys = $state(false);

  // The field this panel targets: PINNED to the prepared field while an unredaction
  // is in progress; otherwise it follows the cursor/work slot as before (the
  // held-field tell is only meaningful in that non-preparing state).
  const ref = $derived(prepare.ref ?? ui.activeSpan ?? ui.workSlot);
  const held = $derived(!prepare.ref && !ui.activeSpan && !!ui.workSlot);
  const anchor = $derived(ref ? anchorOf(ref) : null);
  const slot = $derived(ref ? resolveSlot(ref) : null);
  const ungroundable = $derived(ref ? isUngroundable(ref) : false);
  const isInference = $derived(anchor?.grounding.kind === 'inference');
  const threshold = $derived(anchor?.grounding.kind === 'inference' ? anchor.grounding.threshold : 0);
  // A field already reading its word with a citation on file (an AMBER commit, or
  // the annex of one) has nothing left to prepare. The panel used to keep offering
  // PREPARE UNREDACTION on it — after every commit, and first thing each morning on
  // yesterday's finished record (playtest 2026-12). An uncited or struck field stays
  // preparable: re-deriving it is real work.
  const settled = $derived(
    (slot?.state === 'inserted' || slot?.state === 'propagated') && slot?.via !== 'quippy',
  );
  const fillable = $derived(
    !settled &&
      (slot?.state === 'redacted' || slot?.state === 'inserted' ||
        slot?.state === 'propagated' || slot?.state === 'truth-contradiction'),
  );

  // Citations a commit has already gone out on fold behind one line, so the day's older
  // evidence does not bury the case in hand (playtests 2 and 3). A folded one that is
  // selected for the prepared field always shows; citing it again selects it.
  let showUsed = $state(false);
  const foldedCount = $derived(
    workspace.citations.filter((c, i) => c.used && !prepare.selected.includes(i)).length,
  );

  // The live pane selection (the raw material the FORGE button stakes).
  const sel = $derived(currentSelection());

  // The workspace citations currently selected toward the prepared field, and how
  // many actually corroborate it right now — the inference meter and the
  // initiate-readiness hint (decision A: the grounding total is visible). We don't
  // tell the player WHERE the word is, only how their own selected case scores.
  const selected = $derived(prepare.ref ? selectedCitations() : []);
  const groundedNow = $derived(ref ? selected.filter((c) => corroborates(c, ref)).length : 0);

  // Reset the typed word whenever prepare targets a new field (or stops).
  let lastPrepareRef = $state<string | null>(null);
  $effect(() => {
    if (prepare.ref !== lastPrepareRef) {
      lastPrepareRef = prepare.ref;
      wordBox.word = '';
      wordBox.refused = null;
    }
  });

  // The playtest smoothness fix: after a successful forge (this panel's button OR
  // the `c` hotkey/`cite` command, both of which funnel through forgeCitation), move
  // keyboard focus into the WORD input — but only while an unredaction is prepared;
  // a forge with nothing prepared has no word input to focus. `focusWord.token` is a
  // one-shot counter bumped only inside forgeCitation, so a mere ref change (opening
  // another record, stepping fields) never steals focus here — only an explicit forge does.
  let wordEl = $state<HTMLInputElement | null>(null);
  // One exception (playtest 2026-12): a field that needs SEVERAL spans is not ready
  // for its word after the first one. Taking the keyboard there dropped the player's
  // next `xref <n>` into the WORD box. Focus moves only once the staked case reaches
  // the field's threshold — the same count the GROUNDING meter already shows.
  // Only the token is tracked: PREPARE itself leaves the keyboard on the command line.
  let wordBefore = ''; // what the box held when a forge moved the keyboard to it
  let listEl = $state<HTMLUListElement | null>(null);
  $effect(() => {
    if (focusWord.token === 0) return;
    untrack(() => {
      listEl?.querySelector(`[data-i="${focusWord.index}"]`)?.scrollIntoView({ block: 'nearest' });
      if (!prepare.ref || (isInference && groundedNow < threshold)) return;
      wordBefore = wordBox.word;
      // After the command line has had its turn: PREPARE with a line already cited hands
      // the keyboard there first, and the word is what comes next.
      void nextTick().then(() => wordEl?.focus());
    });
  });

  // Quippy's ghost-text in AMBER's WORD box. Looking is free; Tab (or its chip) takes
  // the word as a Quippy fill: no citation, exposure charged, the run tainted.
  const ghost = $derived(prepare.ref && fillable ? quippyGhost(prepare.ref, wordBox.word) : null);
  const ghostRest = $derived(ghost ? ghost.shown.slice(wordBox.word.trimStart().length) : '');
  function takeGhost() {
    if (!prepare.ref || !ghost) return;
    const target = prepare.ref;
    const propagated = insert(target, ghost.value, 'quippy', (item) => isReachable(item));
    if (propagated.length) logPropagation(target, propagated);
    session.tally.touchesSeen = quippyTouched.size; // taken, not sent away
    cancelPrepare();
    clearRefusals();
  }

  /** Tick or untick a citation by hand; ticking one hands the keyboard to the WORD box. */
  function tick(i: number) {
    toggleSelected(i);
    if (prepare.selected.includes(i) && !(isInference && groundedNow < threshold)) wordEl?.focus();
  }

  function forge() {
    if (!sel) return;
    forgeCitation();
  }

  // AMBER refuses in error-code register — states the fault, offers no consolation. Each
  // line names the field it judged: the prepared field stays pinned while other records
  // are open, so a bare reject read as a verdict on the record on screen (playtest
  // 2026-12-21).
  const REASON_LINE: Record<CommitReason, string> = {
    'wrong-word': 'that is not the missing word. nothing was changed.',
    uncited:
      'the word is right, but no ticked citation contains it. cite it where it is printed in another record.',
    insufficient:
      'the word is right, but it needs more citations. cite other lines that contain it.',
    ungroundable:
      'no reachable record grounds this field yet. open the records it cross-references.',
  };

  const REASON_CODE: Record<CommitReason, string> = {
    'wrong-word': 'E11',
    uncited: 'E21',
    insufficient: 'E22',
    ungroundable: 'E30',
  };

  function reject(code: string, line: string, target: string, cost = 0) {
    log(`${code} REJECT — ${spanLabel(target)}: ${line}${cost ? ` ${cost} min.` : ''}`, 'reject');
  }

  const OWN_RECORD_LINE =
    'the word is right, but the citation is from the same record. cite it where it is printed in another one.';

  function initiate() {
    if (isCiteTail(wordBox.word, wordBefore)) {
      wordBox.word = wordBefore;
      return;
    }
    const word = wordBox.word;
    if (!prepare.ref || !word.trim()) return;
    // `open REF-05` typed here was judged as the missing word, and charged (2026-12-22).
    if (isCommand(word)) {
      wordBox.word = '';
      runCommand(word);
      return;
    }
    // Not judged, so not charged: the button is off, and ENTER here says why.
    if (!selected.length) {
      log(`${spanLabel(prepare.ref)}: cite the word first. select it in another record and press ENTER.`, 'reject');
      return;
    }
    const targetRef = prepare.ref;
    if (shiftOver()) {
      // Not judged, so not a refusal of the word.
      reject('E40', AFTER_HOURS, targetRef);
      return;
    }
    const r = commitWithCitations(targetRef, word.trim(), selected);
    if (!r.ok) {
      spend(REFUSAL_MIN);
      wordBox.refused = r.reason ?? 'uncited';
      wordEl?.select(); // the next word typed replaces the refused one
    }
    if (r.ok) {
      const from = [...new Set((r.citedBy ?? []).map((c) => c.item))].join(', ');
      log(`COMMIT OK — ${spanLabel(targetRef)} := "${word.trim()}", cited from ${from}. on file.`, 'ok');
      if (r.propagatedTo && r.propagatedTo.length) {
        logPropagation(targetRef, r.propagatedTo);
        // Fields that carry the same word fill with it. Said here, or the tally jumps
        // unexplained (playtest 2026-12-21).
        log(`ANNEX — same entry, also restored: ${r.propagatedTo.map(spanLabel).join(', ')}.`, 'ok');
      }
      // Snap the view back to the record the word just landed in (playtest fix): the
      // player may have been reading a shelf volume, or another record entirely, to
      // find the grounding — without this the unredaction lands somewhere off screen
      // and the player never sees it happen. Must run BEFORE noteHonestCommit below,
      // whose first-contact routing (Quippy's uninvited entrance) may deliberately
      // send the view elsewhere — that authored beat wins on the first commit; every
      // later commit routes back to the solved record via this line.
      const solvedIn = splitRef(targetRef).item;
      if (solvedIn !== ui.activeFile) openFile(solvedIn, true);
      // Then the record's next blank, or the word just restored when it was the last one
      // (it used to fall back to the record's first field — playtest 2026-12-21).
      if (redactedSpansOf(solvedIn).length === 0) focusSpan(targetRef);
      bringIntoView(targetRef);
      markUsed(targetRef);
      // The unredaction is done — clear the PREPARE pin (not the workspace: a span
      // can ground more than one field, so staked citations survive).
      cancelPrepare();
      clearRefusals();
      // The last field. The run does not end on this keystroke: QC reports the
      // consignment complete and the shift closes the way every shift closes.
      const done = endState();
      if (done.outcome === 'loop-broken') {
        log(`QC — ${done.restored} of ${done.total} scheduled fields restored, each on a citation. \`end\` transmits the consignment.`, 'ok');
      } else if (done.outcome === 'playing' && consignmentComplete(done)) {
        // Complete, but not by citation alone. AMBER reports the count it can see.
        log(`QC — ${done.restored} of ${done.total} scheduled fields restored. \`end\` transmits the consignment.`, 'ok');
      } else if (deskClear()) {
        log('QC — every scheduled field on the desk is restored. `end` closes the shift.', 'ok');
      }
      announceClock();
      // Quippy's uninvited first contact rides the player's FIRST honest commit
      // (decision v3-C) — it watches the verb land, then makes its case.
      noteHonestCommit(targetRef);
    } else if (
      (r.reason === 'uncited' || r.reason === 'insufficient') &&
      selected.some((c) => c.item === splitRef(targetRef).item && spanContainsWord(c.text, anchorOf(targetRef).truth))
    ) {
      // The staked span carries the word but stands in the field's OWN record (a
      // filled field's line is on screen, and xref lists it). The plain E21 said no
      // citation carries the word, which the screen contradicts — name the real fault.
      reject('E23', OWN_RECORD_LINE, targetRef, REFUSAL_MIN);
      announceClock();
      noteRefusal(targetRef, false);
    } else {
      const reason = r.reason ?? 'uncited';
      reject(REASON_CODE[reason], REASON_LINE[reason], targetRef, REFUSAL_MIN);
      announceClock();
      // A second refusal of the same field is where the easy tool steps in
      // (ui.noteRefusal — rationed; never for E30).
      noteRefusal(targetRef, r.reason === 'ungroundable');
    }
  }

  // Initiate is offered once the player has typed something and selected at least
  // one workspace citation toward it — the gate judges the rest. (You can select a
  // wrong case and learn from the reject; prepare stays active to fix it.)
  const canInitiate = $derived(!!prepare.ref && !!wordBox.word.trim() && selected.length > 0);
  function truncate(s: string, n = 56): string {
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
</script>

<div class="lookup" class:empty={!ref}>
  <div class="lk-head">
    {#if prepare.ref}
      <span class="lbl prepared">UNREDACTION PREPARED</span>
      <span class="target">{spanLabel(prepare.ref)}</span>
      {#if ui.activeFile && ui.activeFile !== splitRef(prepare.ref).item}
        <span class="held">◂ still working this one · {ui.activeFile} on screen</span>
      {/if}
    {:else}
      <span class="lbl">CONCORDANCE</span>
      {#if ref}<span class="target">{spanLabel(ref)}</span>{/if}
      {#if held}<span class="held">◂ still on this one while you read</span>{/if}
    {/if}
  </div>

  <!-- The evidence scrolls; the header above and the commit controls below do not
       (playtest 2026-12-21: a full workspace pushed WORD and INITIATE off the panel). -->
  <div class="lk-scroll">
  {#if ref && anchor}
    {#if settled && !prepare.ref}
      <p class="note subdued">
        FIELD RESTORED. Citation on file. `next` steps to the next outstanding field;
        `next doc` to the next record.
      </p>
    {:else if ungroundable && corpus[splitRef(ref).item].entity_self}
      <p class="note orphan">NO REACHABLE RECORD GROUNDS THIS FIELD. This record is not scheduled for transmittal.</p>
    {:else if ungroundable}
      <p class="note orphan">
        NO REACHABLE RECORD GROUNDS THIS FIELD. It depends on records you have not opened.
        Follow its cross-references until the word stands somewhere, then forge a citation.
      </p>
    {:else}
      <p class="note">
        {#if isInference}
          THIS FIELD TAKES {threshold} CITATIONS. The missing word is printed in other records. Find it in
          {threshold} different lines, cite each one, then type the word.
        {:else}
          The missing word is printed in another record. Find it there, select it, cite it, then type it below.
        {/if}
      </p>
    {/if}
  {:else}
    <p class="note subdued">NO FIELD SELECTED. Open a record; step to a redacted field with j/k or `next`.</p>
  {/if}

  <!-- FORGE — evidence: staking the live pane selection into the workspace. Always
       present — forging no longer needs a target, so the player can stake evidence
       before ever preparing an unredaction (the evidence-first flow). Prominent
       whenever there's a live selection; collapses to a one-line hint otherwise. -->
  <div class="section forge-section">
    <div class="sec-head"><span class="lbl">CITE</span></div>
    {#if sel}
      <div class="forge">
        <button type="button" class="forge-btn" onclick={forge}>
          ＋ CITE THIS · ENTER ◂ {sel.item}
        </button>
        <span class="sel-preview" title={sel.text}>「{truncate(sel.text)}」</span>
      </div>
    {:else}
      <p class="sel-hint">double-click a word in a record, or drag across a line, then press ENTER</p>
    {/if}
  </div>

  <!-- WORKSPACE — the pouch: every citation forged this run, regardless of what's
       prepared. Not preparing: a plain list you can prune. Preparing: the same rows
       become checkboxes — click to count a citation toward the prepared field, with
       the existing ▣/▢ glyph showing which ones actually corroborate it. -->
  {#if workspace.citations.length > 0}
    <div class="divider" aria-hidden="true"></div>
    <div class="section workspace-section">
      <div class="sec-head">
        <span class="lbl">YOUR CITATIONS</span>
        <span class="count">{workspace.citations.length}</span>
      </div>
      <ul class="buffer" bind:this={listEl}>
        {#each workspace.citations as c, i (c.item + c.text + i)}
          {#if c.used && !showUsed && !prepare.selected.includes(i)}
            <!-- folded -->
          {:else if prepare.ref}
            {@const isSel = prepare.selected.includes(i)}
            {@const isSupport = corroborates(c, prepare.ref)}
            <li class="cit selectable" data-i={i} class:selected={isSel} class:supports={isSupport}>
              <button
                type="button"
                class="cit-btn"
                role="checkbox"
                aria-checked={isSel}
                onclick={() => tick(i)}
                onkeydown={(e) => {
                  // ENTER goes on to the word. It used to untick what a click had just ticked.
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  if (canInitiate) initiate();
                  else wordEl?.focus();
                }}
              >
                <span class="chk">{isSel ? '☑' : '☐'}</span>
                <span class="box">{isSupport ? '▣' : '▢'}</span>
                <span class="src">{c.item}</span>
                <span class="quote">「{truncate(c.text)}」</span>
                {#if c.item === splitRef(prepare.ref).item}<span class="own">same record, does not count</span>{/if}
              </button>
            </li>
          {:else}
            <li class="cit" data-i={i}>
              <span class="src">{c.item}</span>
              <span class="quote">「{truncate(c.text)}」</span>
              <button type="button" class="drop" title="remove" onclick={() => removeCitation(i)}>✕</button>
            </li>
          {/if}
        {/each}
      </ul>
      {#if foldedCount > 0}
        <button type="button" class="fold" aria-expanded={showUsed} onclick={() => (showUsed = !showUsed)}>
          {showUsed ? '▾ hide' : '▸ show'} {foldedCount} already used
        </button>
      {/if}
    </div>
  {/if}

  </div>

  <!-- UNREDACT — commit: either the entry point (PREPARE) or, once prepared, the
       word entry + INITIATE. -->
  {#if !prepare.ref}
    {#if ref && fillable && !prepareRefusal(ref)}
      <div class="divider" aria-hidden="true"></div>
      <div class="section unredact-section">
        <button type="button" class="prepare-btn" onclick={() => beginPrepare(ref)}>
          ▶ PREPARE UNREDACTION — {spanLabel(ref)}
        </button>
      </div>
    {/if}
  {:else}
    <div class="divider" aria-hidden="true"></div>
    <div class="section unredact-section">
      

      {#if isInference}
        <p class="meter">GROUNDING {groundedNow}/{threshold} {'▮'.repeat(groundedNow)}{'▯'.repeat(Math.max(0, threshold - groundedNow))}</p>
      {/if}

      <div class="entry">
        <span class="lbl" class:live={wordHasKeys}>WORD{wordHasKeys ? ' ◂ typing goes here' : ''}</span>
        <div class="word-box">
          <input
            type="text"
            spellcheck="false"
            autocomplete="off"
            placeholder={ghost ? '' : 'type the missing word'}
            bind:value={wordBox.word}
            bind:this={wordEl}
            oninput={() => (wordBox.refused = null)}
            onfocus={() => (wordHasKeys = true)}
            onblur={() => (wordHasKeys = false)}
            onkeydown={(e) => {
              if (e.key === 'Enter') initiate();
              else if (e.key === 'Escape') onLeaveWord();
              else if (e.key === 'Tab' && ghost && !e.shiftKey) {
                e.preventDefault();
                takeGhost();
              }
            }}
          />
          {#if ghost}
            <span class="ghost" aria-hidden="true"><span class="ghost-typed">{wordBox.word.trimStart()}</span>{ghostRest}</span>
            <button type="button" class="ghost-take" tabindex="-1" onclick={takeGhost} aria-label="Quippy: take its word">
              ◇ Tab
            </button>
          {/if}
        </div>
      </div>

      <button type="button" class="commit" disabled={!canInitiate} onclick={initiate}>
        {#if !selected.length}
          INITIATE UNREDACTION · {workspace.citations.some((c) => !c.used) ? 'tick or add a citation' : 'needs a citation'}{wordBox.word.trim() ? '' : ' and a word'}
        {:else if !wordBox.word.trim()}
          INITIATE UNREDACTION · needs a word
        {:else}
          ▶ INITIATE UNREDACTION · ENTER
        {/if}
      </button>
      <button type="button" class="cancel" onclick={cancelPrepare}>✕ cancel</button>
      <!-- Quippy's sticker, stuck onto AMBER's own panel right after a refusal: the
           offer lands where the player is already looking. Its chrome, not AMBER's;
           no word on it; a click is a summon. -->
      {#if nudge.kind === 'refusal' && nudge.ref === prepare.ref}
        {#key nudge.token}
          <button type="button" class="q-sticker" onclick={summonQuippy}>
            <span class="q-sticker-mark" aria-hidden="true">◇</span> Skip this one? <span class="q-sticker-go" aria-hidden="true">▸</span>
          </button>
        {/key}
      {/if}
    </div>
  {/if}
</div>

<style>
  .q-sticker {
    display: inline-flex;
    align-items: center;
    gap: 0.5ch;
    width: fit-content;
    align-self: flex-start;
    margin: 0.5rem 0 0 0.6rem;
    padding: 0.35rem 0.8rem;
    border: 0;
    border-radius: 999px;
    background: #f4ecff;
    color: #2a1840;
    font: 600 0.95rem system-ui, 'Segoe UI', sans-serif;
    cursor: pointer;
    transform: rotate(-2deg);
    box-shadow: 0 0 0 2px #b88ce6, 0 4px 20px rgba(157, 107, 214, 0.55);
    animation: q-stick 0.35s cubic-bezier(0.3, 1.7, 0.5, 1) both, q-glow 1.4s ease-in-out 0.4s infinite;
  }
  .q-sticker-mark { color: #7a4fc0; }
  .q-sticker-go { animation: q-go 0.8s ease-in-out infinite; }
  @keyframes q-stick { 0% { transform: scale(0.2) rotate(12deg); opacity: 0; } 100% { transform: scale(1) rotate(-2deg); opacity: 1; } }
  @keyframes q-glow { 50% { box-shadow: 0 0 0 5px rgba(184, 140, 230, 0.55), 0 4px 30px rgba(184, 140, 230, 0.8); } }
  @keyframes q-go { 50% { transform: translateX(4px); } }
  @media (prefers-reduced-motion: reduce) { .q-sticker, .q-sticker-go { animation: none; } }

  .lookup {
    background: var(--amber-bg-raised, #100b06);
    border: 1px solid var(--amber-edge, #3a2c12);
    border-top: 2px solid var(--amber-edge-bright, #6a5220);
    padding: 0.6rem 0.75rem 0.7rem;
    display: flex;
    flex-direction: column;
    flex: 1 1 auto; /* the full column, so the commit controls sit still at the bottom */
    min-height: 0;
    font-family: var(--amber-font, ui-monospace), monospace;
    font-size: 1rem;
    color: var(--amber-fg-dim, #8a6a2c);
  }
  .lk-scroll { flex: 1 1 auto; min-height: 4rem; overflow-y: auto; }
  .lk-head, .divider, .unredact-section { flex: 0 0 auto; }
  .lk-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.6rem;
    margin-bottom: 0.5rem;
    padding-bottom: 0.4rem;
    border-bottom: 1px solid var(--amber-edge, #3a2c12);
  }
  .lbl {
    color: var(--amber-fg-faint, #5a4720);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-size: 0.85rem;
  }
  .lbl.live { color: var(--amber-green, #8ad0a0); }
  .lbl.prepared { color: var(--slot-inserted-fg, #e8a33d); }
  .target { color: var(--amber-fg, #e8b24d); letter-spacing: 0.04em; overflow-wrap: anywhere; }
  .held { color: var(--amber-green, #8ad0a0); font-size: 0.85rem; letter-spacing: 0.04em; }
  .note { margin: 0 0 0.55rem; color: var(--amber-fg-dim, #8a6a2c); line-height: 1.45; font-size: 0.9rem; }
  .note.orphan { color: #b0925a; }
  .note.subdued { color: #5b636e; font-size: 0.85rem; }
  .meter { margin: 0 0 0.5rem; color: var(--amber-green, #8ad0a0); letter-spacing: 0.1em; font-size: 0.85rem; }

  /* Each panel section gets its own small header in the existing label style; a
     hairline divider between sections reads as distinct steps, not one panel doing
     everything at once. */
  .section { display: flex; flex-direction: column; }
  .sec-head { margin-bottom: 0.4rem; display: flex; align-items: baseline; gap: 0.5rem; }
  .sec-head .count { color: var(--amber-fg-dim, #8a6a2c); font-size: 0.85rem; }
  .divider { height: 1px; background: var(--amber-edge, #3a2c12); margin: 0.7rem 0; }

  /* The forge affordance — stake the live selection. */
  .forge { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; flex-wrap: wrap; }
  .forge-btn {
    flex: 0 0 auto;
    background: linear-gradient(#16140c, #100e08);
    color: #d8c08a;
    border: 1px solid #5a4a22;
    border-radius: 2px;
    padding: 0.3rem 0.55rem;
    font: inherit;
    font-size: 0.85rem;
    letter-spacing: 0.03em;
    cursor: pointer;
  }
  .forge-btn:hover { border-color: #8a7234; color: #f0d89a; }
  .sel-preview { color: #9aa9b6; font-style: italic; font-size: 0.85rem; overflow-wrap: anywhere; }
  .sel-hint { color: #4d5560; font-size: 0.85rem; margin: 0; }

  /* The workspace — every forged citation, staked or prepared-selectable. */
  .buffer { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
  .cit {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    background: var(--amber-bg-sunken, #060402);
    border: 1px solid var(--amber-edge, #3a2c12);
    border-radius: 2px;
    padding: 0.3rem 0.45rem;
    font-size: 0.85rem;
  }
  .cit.selectable { padding: 0; }
  .cit.selectable:hover { border-color: var(--amber-edge-bright, #6a5220); }
  .cit.selected { border-color: var(--slot-inserted-fg, #e8a33d); background: rgba(232, 163, 61, 0.06); }
  .cit.supports { border-color: var(--amber-green, #8ad0a0); }
  .cit-btn {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    width: 100%;
    box-sizing: border-box;
    padding: 0.3rem 0.45rem;
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    font-size: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cit .chk { flex: 0 0 auto; color: var(--slot-inserted-fg, #e8a33d); }
  .cit .box { flex: 0 0 auto; color: var(--amber-fg-dim, #8a6a2c); }
  .cit.supports .box { color: var(--amber-green, #8ad0a0); }
  .cit .src {
    flex: 0 0 auto;
    color: var(--amber-fg, #e8b24d);
    font-size: 0.78rem;
    border: 1px solid var(--amber-edge-bright, #6a5220);
    border-radius: 2px;
    padding: 0 0.3ch;
  }
  .cit .quote { flex: 1 1 auto; color: var(--amber-fg-dim, #8a6a2c); font-style: italic; overflow-wrap: anywhere; }
  .cit .own { flex: 0 0 auto; color: var(--amber-red, #e85d5d); font-size: 0.8rem; }
  .cit .drop {
    flex: 0 0 auto;
    background: none; border: none; color: #6b5050; cursor: pointer;
    font: inherit; font-size: 0.85rem; padding: 0;
  }
  .cit .drop:hover { color: var(--slot-contradiction-fg, #e85d5d); }

  .fold {
    align-self: flex-start;
    margin-top: 0.4rem;
    padding: 0;
    background: none;
    border: none;
    color: var(--amber-fg-dim, #8a6a2c);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }
  .fold:hover { color: var(--amber-fg, #e8b24d); }

  /* PREPARE — the entry point into an unredaction. */
  .prepare-btn {
    width: 100%;
    padding: 0.4rem 0.5rem;
    background: linear-gradient(#1a1410, #120e0a);
    color: #d8c08a;
    border: 1px solid #5a4a22;
    border-radius: 2px;
    font: inherit;
    font-size: 0.85rem;
    letter-spacing: 0.04em;
    cursor: pointer;
  }
  .prepare-btn:hover { border-color: #8a7234; color: #f0d89a; }

  .entry { margin: 0.5rem 0 0.6rem; display: flex; flex-direction: column; gap: 0.3rem; }
  .entry input {
    width: 100%;
    box-sizing: border-box; /* padding/border inside the box — no overflow past the module */
    min-width: 0;
    background: #0c0f12;
    border: 1px solid #1c2228;
    border-radius: 2px;
    padding: 0.35rem 0.45rem;
    color: var(--slot-inserted-fg, #e8a33d);
    font: inherit;
    font-size: 0.9rem;
    outline: none;
  }
  /* Quippy's ghost: its violet, laid over AMBER's box. Same metrics as the input. */
  .word-box { position: relative; }
  .ghost {
    position: absolute;
    left: 0;
    top: 0;
    padding: 0.35rem 0.45rem;
    border: 1px solid transparent;
    font-size: 0.9rem;
    white-space: pre;
    pointer-events: none;
    color: rgba(184, 140, 230, 0.6);
    font-style: italic;
  }
  .ghost-typed { visibility: hidden; font-style: normal; }
  .ghost-take {
    position: absolute;
    right: 0.3rem;
    top: 50%;
    transform: translateY(-50%);
    padding: 0.05rem 0.4rem;
    background: #1c1429;
    color: #d9c2f5;
    border: 1px solid #b88ce6;
    border-radius: 999px;
    font: inherit;
    font-size: 0.7rem;
    cursor: pointer;
  }
  .ghost-take:hover { background: #2a1d40; }
  .entry input:focus { border-color: var(--slot-inserted-fg, #e8a33d); }
  .entry input::placeholder { color: #3f4751; }

  .commit {
    width: 100%;
    padding: 0.4rem 0.5rem;
    background: linear-gradient(#15201b, #0c1611);
    color: #8fd6b0;
    border: 1px solid #2a5a44;
    border-radius: 2px;
    font: inherit;
    font-size: 0.85rem;
    letter-spacing: 0.04em;
    cursor: pointer;
  }
  .commit:hover:not(:disabled) { border-color: var(--slot-revealed-fg, #8ad0a0); color: #b6efd0; }
  .commit:disabled { color: #4f5a52; border-color: #1c2620; cursor: default; }

  .cancel {
    margin-top: 0.4rem;
    align-self: flex-start;
    background: none;
    border: none;
    color: #6b5050;
    font: inherit;
    font-size: 0.8rem;
    letter-spacing: 0.03em;
    cursor: pointer;
    padding: 0;
  }
  .cancel:hover { color: var(--slot-contradiction-fg, #e85d5d); }

  .lookup.empty .note { color: #5b636e; }
</style>
