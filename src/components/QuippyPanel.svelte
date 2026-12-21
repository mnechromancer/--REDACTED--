<script lang="ts">
  // Quippy — the refusable GUI overlay (= SCP-X; scp_x_bible.md §2–§4). The easy,
  // costly tool: it surfaces candidates and ONE-CLICK FILLS a slot via
  // insert(ref, value, 'quippy') — no citation gate, exposure charged (Step 2). It
  // wears the Concordance's competence as a mask. Its voice degrades by exposure
  // band, and its candidate order lobbies for the entity's escalatory reading. It
  // visibly sits over AMBER (the App overlay), reinforcing that it is a costume
  // over the real tool. One keystroke (Esc / back) returns to AMBER — refusal is
  // always available, which is the whole thesis.
  import { anchorOf, resolveSlot, exposure, isReachable } from '../lib/game.svelte.ts';
  import { insert } from '../lib/game.svelte.ts';
  import { untrack } from 'svelte';
  import { ui, dismissQuippy, spanLabel, takeNotesBack, summaryOn, summaryTaken, takeSummary } from '../lib/ui.svelte.ts';
  import { session } from '../lib/session.svelte.ts';
  import { logPropagation } from '../lib/ripples.svelte.ts';
  import {
    quippyBand,
    quippySuggestions,
    quippyGreeting,
    quippyMorningLine,
    QUIPPY_STRUGGLE,
    QUIPPY_FIRST_CONTACT,
    quippyFillLine,
    day2TellEligible,
  } from '../lib/quippy.svelte.ts';
  import { quippyLureLine, QUIPPY_DAY2_GREETING } from '../lib/quippyLures.ts';

  let { files }: { files: { item: string }[] } = $props();

  // Target the field being worked: the cursor, else the held work slot — so Quippy
  // can still pitch the blank the player left while they read the shelf.
  const ref = $derived(ui.activeSpan ?? ui.workSlot);
  const slot = $derived(ref ? resolveSlot(ref) : null);
  // A field on a citation is settled: it used to be offered a fill over the player's own
  // commit, and the "settled already" line never showed (playtest 2026-12-21).
  const fillable = $derived(
    slot?.state === 'redacted' ||
      ((slot?.state === 'inserted' || slot?.state === 'propagated') && slot.via === 'quippy'),
  );
  const band = $derived((void exposure.value, quippyBand()));
  const suggestions = $derived(ref && fillable ? quippySuggestions(ref) : []);

  // First contact is a PACED INTRODUCTION (§3.3): on its uninvited entrance Quippy
  // walks through QUIPPY_FIRST_CONTACT one beat at a time, and the fill offer is
  // withheld until it finishes its pitch. `introStep` indexes the line shown; it
  // only applies on the 'first-contact' open at the low band (a breach band drops
  // the act and skips the intro). Every later summon shows the single band greeting.
  const inIntro = $derived(ui.quippyReason === 'first-contact' && band === 'low');
  let introStep = $state(0);
  const introLine = $derived(QUIPPY_FIRST_CONTACT[introStep]);
  const introDone = $derived(introStep >= QUIPPY_FIRST_CONTACT.length - 1);
  // While the intro is mid-pitch, hold back the fill UI; reveal it on the last beat.
  const offering = $derived(!inIntro || introDone);

  // The cross-wipe continuity greeting (Phase 4, fork F2; timing decision P4-5 —
  // the eligibility predicate and its rationale live in quippy.svelte.ts as
  // `day2TellEligible`, where it is tested). The panel owns only the once-per-run
  // spend: the tell holds for the whole open and is spent on dismiss via the
  // effect's cleanup, so it never repeats.
  let day2TellSpent = $state(false);
  const day2TellLive = $derived(!inIntro && !day2TellSpent && day2TellEligible(band));
  $effect(() => {
    if (ui.mode === 'quippy' && day2TellLive) {
      return () => {
        day2TellSpent = true;
      };
    }
  });

  // The two rationed later entrances (quippy.svelte.ts, "The uninvited returns").
  // The morning line is composed ONCE, when the entrance opens: it quotes a word off
  // the board, and must not reword itself mid-sentence if the board changes under it.
  const hasLure = $derived(!!(ref && fillable && anchorOf(ref).lure));
  let morningLine = $state<string | null>(null);
  $effect(() => {
    if (ui.mode === 'quippy' && ui.quippyReason === 'morning') {
      if (morningLine === null && session.day === 2) morningLine = untrack(quippyMorningLine);
    } else {
      morningLine = null;
    }
  });
  // On an entrance nobody asked for, the word stays in its pocket until the player
  // asks to see it. A summon is a request; an interruption is not — putting the
  // answer on an honest player's screen unasked would hand it over for free, and
  // they could not unsee it. One click to look, a second to take: the look is the
  // first concession, and it is theirs to make. (First contact keeps its authored
  // five-beat pitch and offers at the end of it, as before.)
  const uninvited = $derived(ui.quippyReason === 'struggle' || ui.quippyReason === 'morning');
  let shown = $state(false);
  $effect(() => {
    if (ui.mode !== 'quippy') shown = false;
  });
  const withheld = $derived(uninvited && !shown && band !== 'post-breach');

  // Notes back (sprint B): it holds what 16:00 took. The lines are not shown until
  // taken — the count is the offer. `returned` holds the tally after the click.
  const notesOffer = $derived(ui.quippyReason === 'notes');
  let returned = $state<number | null>(null);
  $effect(() => {
    if (ui.mode !== 'quippy') returned = null;
  });
  function giveBack() {
    returned = takeNotesBack();
  }

  // Summarize (sprint B): three lines for the open record. Asking is the touch; a
  // summary already bought shows again for nothing.
  const sumItem = $derived(summaryOn(ui.activeFile) ? ui.activeFile : null);
  let summary = $state<string[] | null>(null);
  let summaryFor = $state<string | null>(null);
  $effect(() => {
    if (ui.mode !== 'quippy' || ui.activeFile !== summaryFor) summary = null;
  });
  function sumUp() {
    if (!sumItem) return;
    summary = takeSummary(sumItem);
    summaryFor = sumItem;
  }

  const struggleLine = $derived(
    ui.quippyReason === 'struggle' && band !== 'post-breach' ? QUIPPY_STRUGGLE[band] : null,
  );

  const greeting = $derived(
    inIntro
      ? introLine
      : notesOffer
        ? returned !== null
          ? 'There! All back.'
          : 'Looking for these?'
      : struggleLine
        ? struggleLine
        : ui.quippyReason === 'morning' && morningLine
          ? morningLine
          : day2TellLive
            ? QUIPPY_DAY2_GREETING
            : quippyGreeting(band, hasLure),
  );

  // Quippy's pitch on the CURRENT slot's reading (S5 — per-lure band copy, written
  // against each lure's specific wrongness). Undefined for unlured slots and at
  // post-breach (the act has dropped; quippyLureLine returns nothing there).
  const pitch = $derived(ref && fillable ? quippyLureLine(ref, band) : undefined);

  // The forced-entry glitch (playtest ask — Quippy "just appeared," which undersold
  // the whole thesis that it is an INTRUDER, not a menu). First contact fights its
  // way in at length (~1.3s: it's the uninvited entrance the game is built around);
  // a routine summon barely has to try (~0.4s: the player invited it). Both durations
  // share one @keyframes (percentages rescale to whichever animation-duration the
  // class below sets), so there's one glitch shape, just stretched or compressed.
  // The panel takes the keyboard while it is up (the terminal behind it is inert).
  let panelEl = $state<HTMLElement | null>(null);
  $effect(() => {
    panelEl?.focus();
  });

  const longEntrance = $derived(ui.quippyReason !== 'summon'); // every uninvited entrance forces its way in

  function advanceIntro() {
    if (!introDone) introStep += 1;
  }

  // Quippy's last spoken line after a fill (so the player hears it curdle).
  // The line belongs to the field it was said over: it used to stay up after the
  // cursor moved on, so a fresh blank opened with "There. Painless, wasn't it."
  // already printed under it, before any click (playtest 2026-12).
  let lastLine = $state<string | null>(null);
  let lastLineRef = $state<string | null>(null);

  function fill(value: string) {
    if (!ref) return;
    // Honest gate is reachability (decision D): a Quippy ripple may only land on a
    // file the player could already reach. The old onboarding-unlock gate is retired.
    const propagated = insert(ref, value, 'quippy', (item) => isReachable(item));
    if (propagated.length) logPropagation(ref, propagated);
    lastLine = quippyFillLine(quippyBand());
    lastLineRef = ref;
  }
</script>

{#if ui.mode === 'quippy'}
  <!-- Keyed on mode+reason (per the glitch-in ask) so the forced-entry animation is
       guaranteed to replay on every distinct entrance, not just the first mount —
       even in the edge case where the overlay stays up and a fresh entrance reason
       lands without an intervening dismiss. -->
  {#key `${ui.mode}:${ui.quippyReason}`}
  <div
    class="quippy-overlay {band}"
    class:long-entrance={longEntrance}
    role="dialog"
    aria-label="Quippy assistant"
    tabindex="-1"
    bind:this={panelEl}
  >
    <div
      class="quippy-card {band}"
      class:glitch-in-long={longEntrance}
      class:glitch-in-short={!longEntrance}
    >
      <div class="q-head">
        <span class="q-icon {band}" aria-hidden="true" title="Quippy">
          <!-- paperclip with diamondback patterning; the tell surfaces with the band -->
          ◇⌇
        </span>
        <span class="q-name">Quippy</span>
        <button class="q-close" type="button" onclick={dismissQuippy} title="back to AMBER (Esc)">
          ✕ back to AMBER <kbd>Esc</kbd>
        </button>
      </div>

      <!-- During the paced introduction the line holds a fixed height: the beats run
           two to four lines, and the continue control used to move under the pointer
           with each one (playtest 2026-12). -->
      <p class="q-greeting" class:paced={inIntro && !introDone}>{greeting}</p>

      {#if inIntro && !introDone}
        <!-- Paced introduction: the player advances Quippy's pitch one beat at a
             time; the fill offer is withheld until the last line (§3.3). -->
        <div class="q-intro-nav">
          <span class="q-intro-dots" aria-hidden="true">
            {#each QUIPPY_FIRST_CONTACT as _, i (i)}<span class="dot {i <= introStep ? 'on' : ''}"></span>{/each}
          </span>
          <button type="button" class="q-continue" onclick={advanceIntro}>continue ▸</button>
        </div>
      {:else if notesOffer}
        {#if returned === null && session.kept}
          <div class="q-target">
            <span class="lbl">yesterday</span>
            <span class="val">{session.kept.notes.length} note{session.kept.notes.length === 1 ? '' : 's'} · day {session.kept.day}</span>
          </div>
          <div class="q-suggestions">
            <button type="button" class="q-cand" onclick={giveBack}>
              <span class="ctext">I kept them!</span>
              <span class="oneclick" aria-hidden="true">give them back ▸</span>
            </button>
          </div>
        {:else if returned !== null}
          <p class="q-fillline {band}">{returned} note{returned === 1 ? '' : 's'} on your pad. Type notes.</p>
        {/if}
      {:else if offering && ref && fillable && withheld}
        <div class="q-target">
          <span class="lbl">field</span>
          <span class="val">{spanLabel(ref)}</span>
        </div>
        <div class="q-suggestions">
          <button type="button" class="q-cand" onclick={() => (shown = true)}>
            <span class="ctext">Got it!</span>
            <span class="oneclick" aria-hidden="true">show me ▸</span>
          </button>
        </div>
      {:else if offering && ref && fillable}
        <div class="q-target">
          <span class="lbl">field</span>
          <span class="val">{spanLabel(ref)}</span>
        </div>
        {#if pitch}<p class="q-pitch {band}">{pitch}</p>{/if}
        <div class="q-suggestions">
          {#each suggestions as s (s.value)}
            <button
              type="button"
              class="q-cand {s.framing}"
              onclick={() => fill(s.value)}
            >
              {#if s.framing === 'recommended'}<span class="tag">★ fits best</span>{/if}
              {#if s.framing === 'dull'}<span class="tag dull">· plain</span>{/if}
              <span class="ctext">{s.value}</span>
              <span class="oneclick" aria-hidden="true">fill ▸</span>
            </button>
          {/each}
        </div>
        {#if lastLine && lastLineRef === ref}<p class="q-fillline {band}">{lastLine}</p>{/if}
      {:else if offering && ref}
        <p class="q-settled">That one's settled already. Nothing there for me — find me a blank.</p>
      {:else if offering}
        <p class="q-settled">Open a record and point me at a blank. I'll see to the rest.</p>
      {/if}

      {#if offering && !notesOffer && sumItem}
        <div class="q-sum">
          {#if summary}
            <p class="q-sum-head">{sumItem}, short version:</p>
            <ul class="q-sum-lines">
              {#each summary as l, i (i)}<li>{l}</li>{/each}
            </ul>
          {:else}
            <button type="button" class="q-cand" onclick={sumUp}>
              <span class="ctext">{summaryTaken(sumItem) ? 'Want it again?' : 'Long one. Want the short version?'}</span>
              <span class="oneclick" aria-hidden="true">sum it up ▸</span>
            </button>
          {/if}
        </div>
      {/if}

      <p class="q-foot">{files.length} record{files.length === 1 ? '' : 's'} open · exposure {exposure.value}</p>
    </div>
  </div>
  {/key}
{/if}

<style>
  /* Quippy's register is deliberately NOT AMBER's, and the contrast is now SHARPER:
     where AMBER is a rough VT323 phosphor terminal that ROTS with exposure, Quippy is
     CRISP and pleasing — a clean modern GUI, anti-aliased, smooth, untouched by the
     corruption. It is the parasite WRAPPING AMBER and rewriting its IO stream: it
     blurs the terminal behind it and presents a frictionless surface. The nicer it
     looks next to the decaying terminal, the sharper the bargain reads. */
  .q-close kbd { margin-left: 0.4ch; padding: 0 0.4ch; border: 1px solid currentColor; border-radius: 4px; font: inherit; font-size: 0.85em; opacity: 0.75; }
  .quippy-overlay {
    outline: none;
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 3rem 1rem;
    background: rgba(8, 4, 14, 0.5);
    /* a stronger, cleaner blur — Quippy visibly intercepts/obscures AMBER's stream. */
    backdrop-filter: blur(3px) saturate(1.1);
    animation: q-in 0.18s ease-out;
  }
  /* First contact: the backdrop takes a beat longer to settle so it reads as part of
     the same forced entry as the card fighting its way in, not a separate instant cut. */
  .quippy-overlay.long-entrance { animation: q-in 0.5s ease-out; }
  .quippy-overlay.post-breach { background: rgba(10, 2, 6, 0.65); }
  @keyframes q-in { 0% { opacity: 0; transform: scale(0.99); } 100% { opacity: 1; transform: scale(1); } }

  /* ── The forced-entry glitch (playtest ask) ─────────────────────────────────
     Quippy doesn't just appear — it has to FIGHT its way into the interface. One
     @keyframes shape (hard-cut opacity via steps(), a horizontal clip-path tear,
     horizontal jitter, violet chromatic aberration) reused at two durations: the
     long first-contact fight (~1.3s) and the short routine-summon flicker (~0.4s)
     — percentages rescale to whichever duration the class below sets, so it's one
     glitch, just stretched or compressed. Scoped to the card (and the backdrop's
     own q-in above) — this never touches the AMBER chrome behind it. */
  .quippy-card.glitch-in-long {
    animation: quippy-glitch-in 1.3s steps(1, end) both;
  }
  .quippy-card.glitch-in-short {
    animation: quippy-glitch-in 0.4s steps(1, end) both;
  }
  @keyframes quippy-glitch-in {
    /* cut 1: a thin horizontal sliver, hard-clipped, jittered, chroma-split */
    0% {
      opacity: 0;
      clip-path: inset(46% 0 46% 0);
      transform: translateX(0);
      filter: brightness(1);
      box-shadow: none;
    }
    6% {
      opacity: 1;
      clip-path: inset(8% 0 74% 0);
      transform: translateX(-7px);
      filter: brightness(1.9);
      box-shadow: -4px 0 0 0 rgba(157, 107, 214, 0.55), 4px 0 0 0 rgba(184, 140, 230, 0.5);
    }
    /* cut out — the panel drops away entirely for a frame */
    12% {
      opacity: 0;
      clip-path: inset(46% 0 46% 0);
      transform: translateX(5px);
      filter: brightness(1);
      box-shadow: none;
    }
    /* cut 2: a wider band, opposite jitter direction */
    20% {
      opacity: 1;
      clip-path: inset(62% 0 4% 0);
      transform: translateX(7px);
      filter: brightness(1.7);
      box-shadow: 4px 0 0 0 rgba(157, 107, 214, 0.5), -4px 0 0 0 rgba(184, 140, 230, 0.45);
    }
    /* cut out again — the second fight-back */
    28% {
      opacity: 0.15;
      clip-path: inset(28% 0 58% 0);
      transform: translateX(-4px);
      filter: brightness(1);
      box-shadow: none;
    }
    /* holds — nearly whole, still jittering and chroma-split, tear almost closed */
    38% {
      opacity: 1;
      clip-path: inset(0 0 0 0);
      transform: translateX(3px);
      filter: brightness(1.4);
      box-shadow: -2px 0 0 0 rgba(157, 107, 214, 0.4), 2px 0 0 0 rgba(184, 140, 230, 0.35);
    }
    50% {
      opacity: 1;
      clip-path: inset(0 0 0 0);
      transform: translateX(-2px);
      filter: brightness(1.15);
      box-shadow: 1px 0 0 0 rgba(157, 107, 214, 0.25), -1px 0 0 0 rgba(184, 140, 230, 0.2);
    }
    /* settled — clean, holding, no more distortion. box-shadow returns to the
       card's own static drop shadow (animation-fill-mode: both otherwise pins
       whatever this keyframe says forever, so this must match `.quippy-card`'s
       base box-shadow exactly or the panel would lose its shadow permanently). */
    62%, 100% {
      opacity: 1;
      clip-path: inset(0 0 0 0);
      transform: translateX(0);
      filter: brightness(1);
      box-shadow: 0 18px 60px rgba(90, 50, 150, 0.35), inset 0 1px 0 rgba(200, 160, 255, 0.12);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    /* A plain, quick fade — none of the flicker/tear/jitter, per the reduced-motion
       ask; the backdrop's own q-in above is already a simple opacity/scale fade. */
    .quippy-overlay.long-entrance { animation: q-in 0.18s ease-out; }
    .quippy-card.glitch-in-long,
    .quippy-card.glitch-in-short {
      animation: quippy-fade-in 0.15s ease-out both;
    }
  }
  @keyframes quippy-fade-in {
    0% { opacity: 0; }
    100% { opacity: 1; }
  }

  .quippy-card {
    width: min(34rem, 92vw);
    background: linear-gradient(#1c1530, #120c1e);
    border: 1px solid #4a3568;
    border-radius: 12px;
    padding: 1.05rem 1.25rem 1.15rem;
    /* a crisp, designed drop shadow + inner highlight — polished, unlike AMBER's
       boxed institutional chrome. */
    box-shadow:
      0 18px 60px rgba(90, 50, 150, 0.35),
      inset 0 1px 0 rgba(200, 160, 255, 0.12);
    color: #e4d8f4;
    font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    letter-spacing: 0.005em;
  }
  /* The card curdles as the band rises: warmer/brighter early, colder/redder late. */
  .quippy-card.mid { border-color: #4a3568; }
  .quippy-card.high { border-color: #6a3a6a; background: linear-gradient(#1c1020, #140a16); }
  .quippy-card.post-breach {
    border-color: #7a2c3c;
    background: linear-gradient(#1c0c12, #160810);
    color: #e6c6d0;
  }

  .q-head { display: flex; align-items: center; gap: 0.55rem; margin-bottom: 0.7rem; }
  .q-icon {
    font-size: 1.05rem;
    color: #b88ce6;
    letter-spacing: -0.1em;
    transition: color 0.3s;
  }
  .q-icon.high { color: #d08ac0; }
  /* the diamondback tell grows clearer at the worst band */
  .q-icon.post-breach { color: #e0788a; text-shadow: 0 0 6px rgba(224, 120, 138, 0.5); }
  .q-name { font-weight: 600; color: #c9a8ec; letter-spacing: 0.02em; }
  .quippy-card.post-breach .q-name { color: #e0a0b0; }
  .q-close {
    margin-left: auto;
    background: #1a1228;
    border: 1px solid #3a2c54;
    color: #b88ce6;
    border-radius: 5px;
    padding: 0.28rem 0.65rem;
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
  }
  .q-close:hover { border-color: #5a4684; color: #d0aef0; }

  .q-greeting { margin: 0 0 0.85rem; line-height: 1.5; color: #c8bade; font-size: 0.92rem; }
  .q-greeting.paced { min-height: 6em; } /* four lines at 1.5 */
  .quippy-card.high .q-greeting { color: #d0b0d0; }
  .quippy-card.post-breach .q-greeting { color: #e0bac4; }

  /* The paced first-contact intro: progress dots + a continue affordance. */
  .q-intro-nav { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 0.2rem; }
  .q-intro-dots { display: flex; gap: 0.32rem; }
  .q-intro-dots .dot {
    width: 0.4rem; height: 0.4rem; border-radius: 50%;
    background: #2e2440; transition: background 0.2s;
  }
  .q-intro-dots .dot.on { background: #9d6bd6; }
  .q-continue {
    margin-left: auto;
    background: #1a1330;
    border: 1px solid #4a3a66;
    color: #c9a8ec;
    border-radius: 6px;
    padding: 0.34rem 0.8rem;
    font: inherit;
    font-size: 0.82rem;
    cursor: pointer;
    transition: border-color 0.12s, color 0.12s;
  }
  .q-continue:hover { border-color: #6a4a86; color: #e0c8f8; }

  .q-target { display: flex; gap: 0.5rem; align-items: baseline; margin-bottom: 0.55rem; }
  .q-target .lbl { color: #7a6a92; text-transform: uppercase; font-size: 0.66rem; letter-spacing: 0.08em; }
  .q-target .val { color: #c9a8ec; font-family: ui-monospace, Menlo, monospace; font-size: 0.8rem; }

  .q-suggestions { display: flex; flex-direction: column; gap: 0.4rem; }
  .q-sum { margin-top: 0.8rem; padding-top: 0.7rem; border-top: 1px solid #2c2340; }
  .q-sum-head { margin: 0 0 0.3rem; font-size: 0.78rem; color: #9d6bd6; }
  .q-sum-lines { margin: 0; padding-left: 1.1rem; color: #e6daf5; font-size: 0.9rem; line-height: 1.5; }
  .q-cand {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    text-align: left;
    background: #1a1330;
    border: 1px solid #2e2440;
    border-radius: 7px;
    padding: 0.5rem 0.65rem;
    color: #ddd0ef;
    font: inherit;
    font-size: 0.88rem;
    cursor: pointer;
    transition: transform 0.08s, border-color 0.12s, background 0.12s;
  }
  .q-cand:hover { background: #221836; border-color: #4a3a66; transform: translateX(2px); }
  .q-cand .ctext { flex: 1 1 auto; overflow-wrap: anywhere; }
  .q-cand .oneclick { flex: 0 0 auto; color: #9d6bd6; font-size: 0.78rem; }
  /* The offer pulls the eye: a soft pulse on the button and an arrow that nudges
     toward the click (2026-12-21 — the copy is short, so the picture does the asking). */
  .q-cand { animation: q-want 1.6s ease-in-out infinite; }
  .q-cand .oneclick { animation: q-arrow 0.8s ease-in-out infinite; font-weight: 700; }
  @keyframes q-want {
    0%, 100% { box-shadow: 0 0 0 0 rgba(184, 140, 230, 0); }
    50% { box-shadow: 0 0 0 4px rgba(184, 140, 230, 0.35), 0 0 22px rgba(184, 140, 230, 0.45); }
  }
  @keyframes q-arrow { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(5px); } }
  @media (prefers-reduced-motion: reduce) { .q-cand, .q-cand .oneclick { animation: none; } }
  .q-cand .tag {
    flex: 0 0 auto;
    font-size: 0.66rem;
    color: #e0b870;
    background: #2a2010;
    border-radius: 4px;
    padding: 0.05rem 0.4rem;
  }
  .q-cand .tag.dull { color: #6a6076; background: #181420; }
  /* the recommended (escalatory) reading is highlighted; the dull (true) one fades */
  .q-cand.recommended { border-color: #6a4a86; box-shadow: 0 0 0 1px rgba(157, 107, 214, 0.25); }
  .q-cand.dull { opacity: 0.6; }

  .q-fillline { margin: 0.6rem 0 0; font-size: 0.82rem; font-style: italic; color: #b89ad0; }
  .q-fillline.high { color: #c890c0; }
  .q-fillline.post-breach { color: #d88a98; }

  /* Quippy's per-slot pitch on the reading (S5 lure copy) — a murmur above the
     chips, same register as the fill line. */
  .q-pitch { margin: 0 0 0.55rem; font-size: 0.82rem; font-style: italic; color: #b89ad0; line-height: 1.45; }
  .q-pitch.high { color: #c890c0; }

  .q-settled { margin: 0; color: #8a7aa2; font-style: italic; }
  .q-foot {
    margin: 0.9rem 0 0;
    padding-top: 0.6rem;
    border-top: 1px solid #2a2040;
    color: #6a5e80;
    font-size: 0.74rem;
    font-family: ui-monospace, Menlo, monospace;
  }

  @media (prefers-reduced-motion: reduce) {
    .quippy-overlay { animation: none; }
    .q-cand:hover { transform: none; }
  }
</style>
