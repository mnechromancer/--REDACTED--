<script lang="ts">
  // Renders one anchor slot via resolveSlot(ref), in AMBER's monochrome-terminal
  // idiom (re-frame §7.4). Owns the four-state grammar plus a fifth, provenance
  // distinction: a Quippy-routed slot carries the entity's violet tell over its
  // normal colour, so the player can see their reliance accumulate per file.
  //
  // Interaction is keybound, not hover-driven (the old GUI model): clicking or
  // focusing a span makes it the terminal's active span, which is what AmberLookup
  // targets. The active span is outlined so the keyboard cursor is always visible.
  import { resolveSlot, overlay } from '../lib/game.svelte.ts';
  import { ui, focusSpan } from '../lib/ui.svelte.ts';
  import { nudge } from '../lib/ui.svelte.ts';

  let { ref }: { ref: string } = $props();

  // The four-state ladder lives in resolveSlot; wrap it in $derived so this span
  // recomputes only when its slot's inputs (overlay) change.
  const slot = $derived(resolveSlot(ref));
  // Provenance is read straight off the overlay entry (orthogonal to display
  // state). The tell renders only when the provenance-visibility toggle is on.
  const via = $derived(overlay[ref]?.via);
  const quippyTainted = $derived(via === 'quippy' && ui.showProvenance);
  const active = $derived(ui.activeSpan === ref);
  // The held work slot (Phase 2 playtest fix's continuity ask): when the cursor has
  // moved to another file to find grounding, the blank being restored should stay
  // visibly marked here so the player can find their way back to it. Dimmer than the
  // live cursor outline (`active`) so the two never compete on the same span — `held`
  // only ever shows when `active` doesn't (the cursor is elsewhere).
  const held = $derived(!active && ui.workSlot === ref);

  // The solve flash (playtest fix — "commit from anywhere" left the unredaction
  // invisible when it landed off screen): pulse briefly the moment THIS span
  // transitions from 'redacted' to any solved state, mirroring FilePane's
  // prev-value-guarded pulse idiom. Fires regardless of which panel drove the
  // commit — the span reacts to its own resolved state, not to who caused it.
  //
  // `{#each ... (j)}` in FilePane keys inlines by POSITION, so switching files can
  // hand this same component instance a brand-new `ref` at the same slot. Guard
  // against that: a `ref` change resets the tracked state without flashing, so a
  // stale prevState from a different anchor's last-seen state never misfires here.
  let solveFlash = $state(false);
  let prevRef: string | null = null;
  let prevState: string | null = null;
  $effect(() => {
    const s = slot.state;
    if (ref !== prevRef) {
      prevRef = ref;
      prevState = s;
      return;
    }
    if (prevState === 'redacted' && s !== 'redacted') {
      solveFlash = true;
      const t = setTimeout(() => (solveFlash = false), 800);
      prevState = s;
      return () => clearTimeout(t);
    }
    prevState = s;
  });

  // Redaction-bar width: a fixed span that does NOT telegraph the hidden word's
  // length (single-word primitive — the length would itself be a clue). A short
  // proper-noun and a long phrase render the same bar until solved.
  const barWidth = 8;

  function select() {
    focusSpan(ref); // cursor + work slot: a clicked field becomes the one being restored
    ui.activeFile = ref.slice(0, ref.indexOf('#'));
  }
</script>

<span
  data-ref={ref}
  class="slot {slot.state}"
  class:quippy-tainted={quippyTainted}
  class:active
  class:held
  class:solve-flash={solveFlash}
  class:eyed={nudge.ref === ref && slot.state === 'redacted'}
  role="button"
  tabindex="0"
  aria-current={active ? 'true' : undefined}
  onclick={select}
  onkeydown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select();
    }
  }}
  onfocus={select}
>
  {#if slot.state === 'redacted'}
    <span class="bar" style="--ch: {barWidth}" aria-label="redacted slot">█████</span>
  {:else if slot.state === 'truth-contradiction'}
    <!-- Only the wrong word, struck — the truth stays withheld until re-derived
         (the old two-span "truth bled in" rendering leaked the unsolved answer). -->
    <span class="lie">{slot.text}</span>
  {:else}
    {slot.text}
  {/if}
</span>

<style>
  /* Quippy is eyeing this blank (a live nudge): its violet over AMBER's bar, with a
     sparkle — the one place its colour touches the record without a fill. */
  .slot.eyed .bar {
    box-shadow: 0 0 0 2px #b88ce6, 0 0 16px 3px rgba(184, 140, 230, 0.75);
    animation: eyed 1.1s ease-in-out infinite;
    position: relative;
  }
  .slot.eyed::after {
    content: '✦';
    color: #e2ccff;
    margin-left: 0.25ch;
    text-shadow: 0 0 8px #b88ce6;
    animation: twinkle 0.9s steps(2, end) infinite;
  }
  @keyframes eyed { 0%, 100% { filter: none; } 50% { filter: hue-rotate(250deg) brightness(1.25); } }
  @keyframes twinkle { 0% { opacity: 1; } 100% { opacity: 0.25; } }
  @media (prefers-reduced-motion: reduce) { .slot.eyed .bar, .slot.eyed::after { animation: none; } }

  /* Slots sit in running prose as discrete fields the archivist fills. In CLI
     idiom they read as inline bracketed tokens rather than rounded GUI chips. */
  .slot {
    position: relative;
    cursor: pointer;
    margin: 0 0.12em;
    padding: 0.02em 0.3em;
    border-radius: 1px;
    overflow-wrap: anywhere;
  }
  /* The keyboard cursor: the active span is always visibly outlined, since
     traversal is keybound, not hover-driven. */
  .slot.active {
    outline: 1px solid var(--slot-inserted-fg);
    outline-offset: 1px;
    background: rgba(232, 163, 61, 0.08);
  }
  .slot:focus-visible {
    outline: 1px solid var(--slot-inserted-fg);
    outline-offset: 1px;
  }
  /* The held work slot — dimmer than the live cursor outline (dashed, no fill) so a
     player who has navigated away to find grounding can still spot their blank when
     they land back on this file. */
  .slot.held {
    outline: 1px dashed var(--slot-inserted-fg);
    outline-offset: 1px;
    background: rgba(232, 163, 61, 0.05);
  }

  /* 1. Redacted — a word "painted over" with ink, the old-record look. It must NOT
        warp line spacing: the bar is sized to the LINE BOX (1em tall, no border ring,
        no extra vertical padding) so a redacted line is the same height as a clear one.
        A flat ink fill with a faint paint texture; sits on the baseline like a word.
        user-select off so the value can't be lifted from the DOM (and a forged-citation
        drag across it picks up no letters of the hidden word). */
  .slot.redacted {
    padding: 0;
    margin: 0 0.1em;
  }
  .slot.redacted .bar {
    display: inline-block;
    width: calc(var(--ch, 6) * 0.58ch);
    height: 1em;
    line-height: 1em;
    vertical-align: text-bottom;
    color: transparent;
    /* painted ink: a near-black wash with a subtle horizontal brush texture, so it
       reads as redaction APPLIED to the page, not a GUI chip. */
    background-color: var(--slot-redacted-bg, #161310);
    background-image: repeating-linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.55) 0,
      rgba(0, 0, 0, 0.15) 2px,
      rgba(0, 0, 0, 0.55) 4px
    );
    border-radius: 0;
    /* The edge of the ink: black on black was missed, worst inside bold (playtest 2026-12-21). */
    box-shadow: inset 0 0 0 1px var(--slot-redacted-edge);
    user-select: none;
  }

  /* 2. Player-inserted — amber, bracketed like a typed entry. */
  .slot.inserted {
    color: var(--slot-inserted-fg);
    border-bottom: 1px solid var(--slot-inserted-underline);
  }
  .slot.inserted::before { content: '['; color: var(--slot-inserted-underline); }
  .slot.inserted::after { content: ']'; color: var(--slot-inserted-underline); }

  /* 3. Propagated — teal cross-file mutation, dotted underline + faint glitch. */
  .slot.propagated {
    color: var(--slot-propagated-fg);
    border-bottom: 1px dotted var(--slot-propagated-underline);
    animation: slot-glitch 4s steps(1) infinite;
  }

  /* 4. Truth-contradiction — the wrong word sitting struck in the record. The
        truth renders NOWHERE here (invariant 2/3): the strike says "this
        disagrees with the record"; recovering what belongs is the re-derive. */
  .slot.truth-contradiction {
    background: #1f0d0d;
    border: 1px solid var(--slot-contradiction-fg, #e85d5d);
    animation: reveal-flash 0.7s ease-out;
  }
  .slot.truth-contradiction .lie {
    color: var(--slot-contradiction-fg);
    text-decoration: line-through;
  }

  /* Coherent reveal — guess matched, or truth shown for an unguessed slot. */
  .slot.revealed {
    color: var(--slot-revealed-fg);
    border-bottom: 1px solid #224a30;
    animation: reveal-flash 0.7s ease-out;
  }

  /* 5. Provenance modifier — a Quippy-routed slot carries the entity's tell: a
        violet underglow over whatever the slot's colour already is. AMBER-routed
        slots get nothing (clean is honest). A glance shows reliance per file. */
  .slot.quippy-tainted {
    text-shadow: 0 0 6px var(--slot-via-quippy-tell);
    border-bottom-color: var(--slot-via-quippy-tell);
  }

  @keyframes reveal-flash {
    0% { box-shadow: 0 0 0 0 rgba(232, 93, 93, 0); filter: brightness(1.8); }
    30% { box-shadow: 0 0 12px 2px rgba(232, 93, 93, 0.5); }
    100% { box-shadow: 0 0 0 0 rgba(232, 93, 93, 0); filter: brightness(1); }
  }

  /* The solve flash — "the word just landed here," fired wherever the commit
     resolves regardless of which panel drove it (see the $effect above). A bright
     amber outline/glow that decays over ~0.8s, distinct from the steady-state
     `.inserted`/`.revealed` colouring underneath it. */
  .slot.solve-flash {
    animation: solve-flash 0.8s ease-out;
  }
  @keyframes solve-flash {
    0% {
      outline: 2px solid var(--slot-inserted-fg, #e8a33d);
      outline-offset: 2px;
      box-shadow: 0 0 14px 3px rgba(232, 163, 61, 0.7);
      filter: brightness(1.6);
    }
    100% {
      outline: 2px solid transparent;
      outline-offset: 2px;
      box-shadow: 0 0 0 0 rgba(232, 163, 61, 0);
      filter: brightness(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .slot.truth-contradiction,
    .slot.revealed { animation: none; }
    .slot.quippy-tainted { text-shadow: none; text-decoration: underline wavy var(--slot-via-quippy-tell); }
    .slot.solve-flash { animation: none; }
  }
</style>
