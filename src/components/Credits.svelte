<script lang="ts">
  // Who the canon belongs to. Closed until asked for, so it stays out of the fiction.
  import { LICENSE_URL, SCP_WIKI, SOURCES } from '../lib/credits.ts';
  let open = $state(false);
</script>

<div class="credits">
  <button type="button" class="toggle" aria-expanded={open} onclick={() => (open = !open)}>
    {open ? 'close credits' : 'credits'}
  </button>
  {#if open}
    <div class="panel">
      <p>
        Site-41B is unofficial fan fiction set in the world of the
        <a href={SCP_WIKI} target="_blank" rel="noreferrer">SCP Foundation</a>. The Foundation, its object
        classes and Site-41 come from the SCP Wiki, which is shared under
        <a href={LICENSE_URL} target="_blank" rel="noreferrer">CC BY-SA 3.0</a>.
      </p>
      <p>These articles shaped the game most:</p>
      <ul>
        {#each SOURCES as s (s.url)}
          <li><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>, by {s.author}</li>
        {/each}
      </ul>
      <p>Site-41B, its records and Quippy are by Jamison Ducey. The authors above had no part in making the game.</p>
      <p>The story of Site-41B is shared under <a href={LICENSE_URL} target="_blank" rel="noreferrer">CC BY-SA 3.0</a> too.</p>
    </div>
  {/if}
</div>

<style>
  .credits { flex-basis: 100%; margin-top: 0.9rem; font-size: 0.85rem; color: #9a8a66; }
  .toggle {
    padding: 0.2rem 0;
    background: none;
    border: 0;
    border-bottom: 1px dotted currentColor;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .toggle:hover, .toggle:focus-visible { color: #d9c9a0; }
  .panel { max-width: 62ch; margin-top: 0.7rem; line-height: 1.55; color: #c9bd9e; }
  .panel p { margin: 0 0 0.6rem; }
  .panel ul { margin: 0 0 0.6rem; padding-left: 1.2rem; }
  .panel a { color: #e8b24d; }
</style>
