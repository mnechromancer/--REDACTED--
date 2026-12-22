<script lang="ts">
  // Quippy at the corner of the terminal (2026-12-21). Between its rationed
  // entrances it used to be a small violet button; an honest player could forget it
  // existed. Now it is a character on the glass: it idles, blinks, watches the blank
  // being worked, and REACTS — a hop and a two-word bubble when AMBER refuses, a wave
  // when a field has sat prepared too long, a stretch each morning. Everything here
  // is its own chrome (violet, rounded, soft — nothing of AMBER's), it never shows a
  // word, and it never takes the keyboard: clicking it is the summon the button
  // always was. Original mascot: a folded-wire diamond with two eyes.
  import { ui, nudge, nudgeQuippy, clearNudge, summonQuippy, prepare, runEnded } from '../lib/ui.svelte.ts';
  import { session } from '../lib/session.svelte.ts';
  import { breaches } from '../lib/game.svelte.ts';
  import { quippyBand } from '../lib/quippy.svelte.ts';

  const BUBBLE: Record<string, string[]> = {
    late: ["I'm still open!"], // after 1600: AMBER takes no more work, it does
    refusal: ['I found it.', 'Want to see it?', 'I can look that up.'], // never a comment on the guess itself
    idle: ['I can look this up.', 'I found this one.'],
    opened: ["I'm down here!"],
    morning: ['Morning!'],
    long: ['Short version?', 'I can sum this up.'],
  };
  const BUBBLE_MS = 9000;
  const IDLE_MS = 40000;

  const visible = $derived(session.quippyMet && ui.mode === 'amber' && breaches.size === 0 && !runEnded());
  const band = $derived(quippyBand());

  // The bubble: picked when a nudge lands, cleared after a few seconds. The glow on
  // the blank (SlotSpan reads nudge.ref) lasts exactly as long.
  let line = $state<string | null>(null);
  let hops = $state(0);
  $effect(() => {
    const token = nudge.token;
    const kind = nudge.kind;
    if (!kind || token === 0) {
      line = null;
      return;
    }
    const pool = BUBBLE[kind];
    line = pool[token % pool.length];
    hops = token;
    const t = setTimeout(clearNudge, BUBBLE_MS);
    return () => clearTimeout(t);
  });

  // A field left prepared with no commit: one wave per field.
  let wavedAt: string | null = null;
  $effect(() => {
    const ref = prepare.ref;
    if (!ref || ref === wavedAt) return;
    const t = setTimeout(() => {
      if (prepare.ref === ref && nudgeQuippy('idle', ref)) wavedAt = ref;
    }, IDLE_MS);
    return () => clearTimeout(t);
  });

  // It says hello when it first shows up at the corner, and each morning.
  let greetedDay = 0;
  $effect(() => {
    if (!visible || greetedDay === session.day) return;
    const first = greetedDay === 0;
    greetedDay = session.day;
    const t = setTimeout(() => nudgeQuippy(first ? 'opened' : 'morning', null), 900);
    return () => clearTimeout(t);
  });

  // The eyes follow the blank it wants: left toward the record, up toward the panel.
  const looking = $derived(nudge.kind === 'refusal' || nudge.kind === 'idle');
</script>

{#if visible}
  <button
    type="button"
    class="peeker {band}"
    class:nudged={!!line}
    onclick={summonQuippy}
    title="Quippy (Tab, off the line)"
    aria-label="Quippy{line ? ` — ${line}` : ''}"
  >
    {#if line}
      {#key hops}
        <span class="bubble" role="status">{line}</span>
      {/key}
    {/if}
    {#key hops}
      <span class="body" class:hop={!!line}>
        <svg viewBox="0 0 64 72" width="92" height="104" aria-hidden="true">
          <!-- one length of wire, folded into a diamond with a tail -->
          <path class="wire" d="M32 6 L54 30 L32 56 L12 32 L30 14 L44 30 L32 44 L24 34" />
          <path class="tail" d="M32 56 Q36 64 28 68" />
          <g class="eyes" class:looking>
            <ellipse class="eye" cx="24" cy="30" rx="4.2" ry="5.2" />
            <ellipse class="eye" cx="40" cy="30" rx="4.2" ry="5.2" />
            <circle class="pupil" cx="24.6" cy="30.6" r="1.9" />
            <circle class="pupil" cx="40.6" cy="30.6" r="1.9" />
          </g>
        </svg>
      </span>
    {/key}
    <span class="ring" aria-hidden="true"></span>
  </button>
{/if}

<style>
  .peeker {
    position: fixed;
    right: 2.4rem;
    bottom: 6.2rem;
    z-index: 30; /* over the terminal, under its own panel (40) and the ending (60) */
    width: 104px;
    height: 116px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    font-family: system-ui, 'Segoe UI', sans-serif; /* its chrome, not AMBER's */
    -webkit-tap-highlight-color: transparent;
  }
  .body {
    position: absolute;
    inset: 6px;
    display: block;
    animation: bob 3.2s ease-in-out infinite;
    filter: drop-shadow(0 0 8px rgba(157, 107, 214, 0.55));
    transform-origin: 50% 100%;
  }
  .body.hop { animation: hop 0.7s cubic-bezier(0.3, 1.6, 0.5, 1) 3, bob 3.2s ease-in-out 2.1s infinite; }
  .wire, .tail {
    fill: none;
    stroke: #b88ce6;
    stroke-width: 4.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .peeker.mid .wire, .peeker.mid .tail { stroke: #c48ad8; }
  .peeker.high .wire, .peeker.high .tail { stroke: #d08ac0; }
  .eye { fill: #f4ecff; }
  .pupil { fill: #1a1024; transition: transform 0.25s ease-out; }
  .eyes { animation: blink 4.6s steps(1, end) infinite; transform-origin: 32px 30px; }
  .eyes.looking .pupil { transform: translate(-1.8px, -1.6px); }
  .peeker:hover .body { filter: drop-shadow(0 0 14px rgba(184, 140, 230, 0.9)); }
  .peeker:hover .pupil { transform: translate(0, 1px) scale(1.15); }

  /* The pulse behind it while a nudge is live — the "click me" the old button lacked. */
  .ring {
    position: absolute;
    left: 50%;
    top: 46%;
    width: 54px;
    height: 54px;
    margin: -27px 0 0 -27px;
    border-radius: 50%;
    border: 2px solid rgba(184, 140, 230, 0.7);
    opacity: 0;
    pointer-events: none;
  }
  .peeker.nudged .ring { animation: ring 1.3s ease-out infinite; }

  .bubble {
    position: absolute;
    right: 92px;
    bottom: 74px;
    white-space: nowrap;
    padding: 0.4rem 0.75rem;
    border-radius: 14px 14px 3px 14px;
    background: #f4ecff;
    color: #2a1840;
    font-size: 0.95rem;
    font-weight: 600;
    box-shadow: 0 4px 18px rgba(157, 107, 214, 0.45), 0 0 0 2px #b88ce6;
    animation: pop 0.32s cubic-bezier(0.3, 1.7, 0.5, 1) both;
    transform-origin: 100% 100%;
  }

  @keyframes bob { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-5px) rotate(3deg); } }
  @keyframes hop {
    0%, 100% { transform: translateY(0) scale(1, 1); }
    25% { transform: translateY(0) scale(1.12, 0.86); }
    55% { transform: translateY(-20px) scale(0.94, 1.08) rotate(-6deg); }
    80% { transform: translateY(0) scale(1.06, 0.94); }
  }
  @keyframes blink { 0%, 93%, 100% { transform: scaleY(1); } 95%, 98% { transform: scaleY(0.1); } }
  @keyframes ring { 0% { transform: scale(0.7); opacity: 0.9; } 100% { transform: scale(2.1); opacity: 0; } }
  @keyframes pop { 0% { transform: scale(0.2); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }

  @media (prefers-reduced-motion: reduce) {
    .body, .body.hop, .eyes, .peeker.nudged .ring, .bubble { animation: none; }
    .peeker.nudged .ring { opacity: 0.6; }
  }
  @media (max-width: 58rem) {
    .peeker { right: 0.6rem; bottom: 7.4rem; transform: scale(0.8); transform-origin: 100% 100%; }
  }
</style>
