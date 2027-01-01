<script lang="ts">
  import Credits from './Credits.svelte';
  // The end-state surface (design_document.md §6, scp_x_bible.md §5). Reads the
  // no-Quippy ending from provenance, not a counter. Two terminal outcomes:
  //   loop-broken — the true ending: the corpus reconstructed by hand, zero Quippy.
  //   breach     — an entity completed its re-shelving (recovery stays first-class:
  //                breaches are board state, so this surfaces only on a breached
  //                board and the player could have recovered before it).
  // 'playing' renders nothing.
  import { endState } from '../lib/game.svelte.ts';

  import { session } from '../lib/session.svelte.ts';
  import { manifestLines } from '../lib/os.ts';
  import { ANNEX_REPLY } from '../lib/mail.svelte.ts';
  import { clearSave } from '../lib/persist.svelte.ts';
  import { runEnded, runReadback } from '../lib/ui.svelte.ts';


  // A new shift erases the held run first — otherwise the reload would offer to
  // resume the run that just ended.
  function newShift() {
    clearSave();
    location.reload();
  }

  const e = $derived(endState());
  // The true ending waits for the transmittal: a complete board is not the end of
  // the shift until the player closes it (`end` — ui.endShift sets the flag). A
  // breach is board state and shows the moment it is true.
  // A complete board that was ever assisted also ends at the transmittal, as a
  // breach (bible §5 — every other outcome is one). It is told differently from the
  // exposure breach: nothing went soft; the record went out whole, which is worse.
  const assistedClose = $derived(e.outcome === 'playing' && session.transmitted);
  const showing = $derived(runEnded(e));

  // The true ending prints the transmittal manifest (sprint A): every field with
  // the citation it went out on. The run read back as the record of the work.
  const manifest = $derived(showing && e.outcome === 'loop-broken' ? manifestLines() : []);
  const readback = $derived(showing ? runReadback(e.outcome === 'loop-broken') : []);
</script>

{#if showing}
  <div class="end-overlay" class:breach={e.outcome !== 'loop-broken'}>
    <div class="end-card" class:breach={e.outcome !== 'loop-broken'}>
      {#if e.outcome === 'loop-broken'}
        <div class="stamp broken">THE LOOP BREAKS</div>
        <p class="line">
          The record is whole, and every word of it stands on a citation. {e.restored} of {e.total} restored and
          transmitted, not one assist taken.
        </p>
        <p class="sub">
          Quippy got no help from you. Starved of the hand it needed, it cannot finish
          its re-shelving. The terminal goes quiet. You read the record without letting
          anything read it for you — and that is the only way out.
        </p>
      {:else if assistedClose}
        <div class="stamp breached">CONTAINMENT BREACH</div>
        <p class="line">
          The record went out whole. You took the easy way {e.quippyAssists} time{e.quippyAssists === 1 ? '' : 's'}, and a whole record is
          what the entity was waiting on. It needed a hand to finish the filing. It had yours.
        </p>
        <p class="sub">
          It was always the helpful one. Every click you gave it was a click it spent.
          The site does not log what happens next.
        </p>
      {:else}
        <div class="stamp breached">CONTAINMENT BREACH</div>
        <p class="line">
          The record has gone soft past holding. You took the easy way {e.quippyAssists} time{e.quippyAssists === 1 ? '' : 's'}, and the entity
          used your hand to re-index itself out of containment.
        </p>
        <p class="sub">
          It was always the helpful one. Every click you gave it was a click it spent.
          The site does not log what happens next.
        </p>
      {/if}
      {#if readback.length}
        <div class="readback">
          {#each readback as r, i (i)}<p>{r}</p>{/each}
        </div>
      {/if}
      {#if manifest.length}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="manifest" tabindex="0" role="region" aria-label="transmittal manifest">
          <p class="manifest-head">TRANSMITTAL MANIFEST — {manifest.length} field(s), each on its citation</p>
          {#each manifest as m, i (i)}<p class="manifest-line">{m}</p>{/each}
        </div>
      {/if}
      {#if e.outcome === 'loop-broken'}
        <div class="reply" role="note" aria-label="one new message">
          <p class="reply-head">1 NEW MESSAGE · INBOUND LINE</p>
          <p class="reply-meta">FROM: {ANNEX_REPLY.from}</p>
          <p class="reply-meta">SUBJ: {ANNEX_REPLY.subject}</p>
          <p class="reply-body">{ANNEX_REPLY.body}</p>
        </div>
      {/if}
      <button class="restart" onclick={newShift}>↺ NEW SHIFT</button>
      <Credits />
    </div>
  </div>
{/if}

<style>
  .end-overlay {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    background: rgba(4, 6, 8, 0.9);
    backdrop-filter: blur(2px);
    animation: end-in 0.5s ease-out;
    font-family: ui-monospace, "SFMono-Regular", Menlo, monospace;
  }
  .end-card {
    max-width: 36rem;
    max-height: calc(100% - 3.4rem - 2px); /* opened credits make it taller than the window */
    overflow-y: auto;
    background: #07120d;
    border: 1px solid #1c4a3c;
    border-radius: 5px;
    padding: 1.7rem 1.8rem;
    box-shadow: 0 0 0 1px #0c1c1a, 0 16px 60px rgba(0, 0, 0, 0.6);
  }
  .end-card.breach { background: #160808; border-color: #6b2424; }
  .stamp {
    display: inline-block;
    margin-bottom: 1.1rem;
    padding: 0.2rem 0.6rem;
    font-size: 0.8rem;
    font-weight: 600;
    letter-spacing: 0.14em;
    border: 1px solid;
    border-radius: 2px;
  }
  .stamp.broken { color: var(--slot-revealed-fg, #8ad0a0); border-color: #2f6a44; }
  .stamp.breached { color: var(--slot-contradiction-fg, #e85d5d); border-color: #8a2c2c; }
  .line { margin: 0 0 0.9rem; line-height: 1.6; color: #c4d4ce; font-size: 0.9rem; }
  .end-card.breach .line { color: #d8c4c4; }
  .sub { margin: 0 0 1.5rem; line-height: 1.6; color: #7d8a86; font-size: 0.82rem; }
  .end-card.breach .sub { color: #9a8080; }
  .readback { margin: -0.6rem 0 1.2rem; padding-left: 0.7rem; border-left: 2px solid currentColor; color: #9fb3ac; font-size: 0.82rem; }
  .end-card.breach .readback { color: #b89a9a; }
  .readback p { margin: 0; line-height: 1.6; }
  .reply { margin: 0 0 1.1rem; padding: 0.55rem 0.7rem; border: 1px dashed #2f6a44; font-size: 0.82rem; line-height: 1.5; color: #c4d4ce; animation: reply-in 0.6s ease-out 2.5s both; }
  .reply-head { margin: 0 0 0.3rem; letter-spacing: 0.1em; color: var(--slot-revealed-fg, #8ad0a0); }
  .reply-meta { margin: 0; color: #7d8a86; }
  .reply-body { margin: 0.35rem 0 0; white-space: pre-line; }
  @keyframes reply-in { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .reply { animation: none; } }
  .manifest {
    /* Whole lines, and a bar that is always drawn: it was cut mid-line with nothing to
       say there was more (playtest 2026-12-21). */
    max-height: calc(1.35em * 14 + 0.35rem); /* the heading and 13 lines */
    overflow-y: scroll;
    scrollbar-color: #4c9a68 #0c1c1a;
    margin: 0.8rem 0 1rem;
    padding: 0.5rem 0.7rem 0;
    border: 1px solid currentColor;
    text-align: left;
    font-size: 0.82em;
    line-height: 1.35;
    opacity: 0.9;
  }
  .manifest-head { margin: 0 0 0.35rem; letter-spacing: 0.08em; }
  .manifest-line { margin: 0; white-space: pre-wrap; }
  .manifest-line:last-child { margin-bottom: 0.5rem; }
  .restart {
    padding: 0.5rem 1.1rem;
    background: linear-gradient(#10302b, #0a201d);
    color: #8fe6da;
    border: 1px solid var(--slot-propagated-fg, #3dd6c4);
    border-radius: 3px;
    font: inherit;
    font-size: 0.82rem;
    letter-spacing: 0.06em;
    cursor: pointer;
  }
  .end-card.breach .restart {
    background: linear-gradient(#301010, #200a0a);
    color: #e89a9a;
    border-color: #8a2c2c;
  }
  .restart:hover { filter: brightness(1.2); }
  @keyframes end-in { 0% { opacity: 0; } 100% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .end-overlay { animation: none; } }
</style>
