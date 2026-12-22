<script lang="ts">
  // Redding's index card, taped over the panel (card.ts has the words). Paper, not
  // phosphor: it must not be mistaken for AMBER talking, nor for the violet thing.
  import type { CardStep } from '../lib/card.ts';
  import { setCardDown } from '../lib/desk.svelte.ts';

  let { step, down, run, fill }: {
    step: CardStep;
    down: boolean;
    run: (line: string) => void;
    fill: (line: string) => void;
  } = $props();
</script>

{#if down}
  <button type="button" class="tab" onclick={() => setCardDown(false)}>show Redding's card</button>
{:else}
  <section class="card" aria-label="Redding's card">
    <div class="head">
      <span class="part">{step.part}</span>
      <button type="button" class="off" onclick={() => setCardDown(true)}>take it down ✕</button>
    </div>
    {#key step.id}
      <div class="step" role="status">
        <p>{step.text}</p>
        {#if step.command}
          {@const c = step.command}
          <p class="do">
            <button type="button" class="cmdline" onclick={() => (c.fill ? fill(c.line) : run(c.line))}>{c.line.trim()}{c.fill ? ' …' : ''}</button>
            {#if c.note}<span class="note">{c.note}</span>{/if}
          </p>
        {/if}
      </div>
    {/key}
  </section>
{/if}

<style>
  .card {
    flex: 0 0 auto;
    position: relative;
    z-index: 3; /* on the glass, over the scanlines */
    margin: 0.35rem 0.3rem 0.15rem;
    padding: 0.5rem 0.9rem 0.6rem;
    background: #e6dcbd;
    color: #2a2418;
    border-radius: 2px;
    box-shadow: 0 3px 14px rgba(0, 0, 0, 0.7);
    transform: rotate(-0.35deg);
    font: 1rem/1.4 'Courier New', Courier, monospace;
    text-shadow: none;
  }
  .card::before {
    content: '';
    position: absolute;
    top: -0.45rem;
    left: 50%;
    width: 5.5rem;
    height: 0.9rem;
    margin-left: -2.75rem;
    background: rgba(214, 200, 150, 0.75);
    transform: rotate(1.2deg);
  }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
  .part { font-size: 0.8rem; font-weight: 700; color: #8a2f22; letter-spacing: 0.06em; }
  .off, .tab { background: none; border: 0; font: inherit; font-size: 0.8rem; cursor: pointer; }
  .off { color: #5f553c; padding: 0; }
  .off:hover { color: #8a2f22; }
  .tab {
    flex: 0 0 auto;
    align-self: flex-end;
    background: #e6dcbd;
    color: #2a2418;
    padding: 0.15rem 0.7rem;
    border-radius: 2px;
    font-family: 'Courier New', Courier, monospace;
  }
  .step { animation: write 0.45s ease-out; }
  .step p { margin: 0.2rem 0 0; font-weight: 600; }
  .do { display: flex; align-items: baseline; gap: 0.8rem; }
  .step p.do { margin-top: 0.45rem; }
  .cmdline {
    background: #17251c;
    color: #8ad0a0;
    border: 0;
    border-radius: 2px;
    padding: 0.2rem 0.7rem;
    font: 700 1rem 'Courier New', Courier, monospace;
    cursor: pointer;
  }
  .cmdline:hover { background: #21382a; color: #b6efd0; }
  .note { font-size: 0.85rem; color: #5f553c; }
  @keyframes write { from { opacity: 0; background: #fff6cf; } to { opacity: 1; background: transparent; } }
  @media (prefers-reduced-motion: reduce) { .step { animation: none; } }
</style>
