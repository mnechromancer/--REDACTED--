# Handoff — ⟦REDACTED⟧ (SCP terminal decipherment game)

Onboarding pointer for a fresh session. The compressed always-loaded version is `CLAUDE.md`
at the repo root; this doc is the human-readable routing layer. Current frame: **v3**
(2026-07-04) — read `planning/reset_v3_intake.md` for the pivot and
`planning/amber_build_decisions.md` for every decision since.

## 1. What this is

A text/document game. The player is a **temp archivist at an irrelevant Foundation records
satellite** that receives a batch of heavily-redacted Site-41B documents every day at 4 AM
and loses the batch — plus every note about it — to an unexplained erasure at 4 PM. The only
thing that survives is a **properly-cited reconstruction committed in AMBER**, the site's
ancient, honest records OS. **Quippy**, a friendly helper that rides the batch, is the
entity `SCP-41B-000`: it makes unredaction one-click easy, and every assist raises exposure
and permanently taints the run. The true ending is reconstructing the whole corpus with
zero Quippy touches.

One line: *the easy tool reads the files for you and lets the thing out; learn the files
well enough to read them yourself, and you starve it.*

## 2. Routing

| Question | Doc |
|---|---|
| Mechanics, schema, engine, build order | `spec_game.md` |
| Setting, canon, cast, cosmology | `site_41b.md` |
| Quippy: nature, voice, tells, endgame | `scp_x_bible.md` |
| How to author an entry | `entry_authoring.md` |
| Concept keys / the grounding graph | `concept_key_registry.md` |
| Agentic method / personas | `agents.md` |
| Current work, phases, decisions | `planning/` (`reset_v3_intake.md`, `roadmap.md`, `amber_build_decisions.md`) |
| History (superseded specs, completed handoffs, prior pivots) | `archive/` |
| Pre-canon research (never ships) | `discovery/` |

## 3. Environment

- **Repo:** Svelte 5 (runes) + Vite + TS. `npm install`, then `npm run dev` /
  `npm run build:corpus` / `npm run check` / `npm run test`. Do **not** re-scaffold.
- **Obsidian:** open `vault/` as the vault root (never the repo root — keeps
  `node_modules/` and source out of the index). Entries in `vault/entries/` are parsed
  game data; `vault/docs/` is specs. Edit anchor YAML in Source mode.
- **Authoring plugin:** `plugins/site41b-authoring/` — build validator + Claude wiki
  generator; `npm run plugin:install`.

## 4. Where we are (2026-12-21)

- **Live** at GitHub Pages, deployed on every push to `main` with the tests as the gate.
  397 tests. Truths ship in the client bundle; accepted for the prototype.
- **Built:** the engine and the v3 frame, all three days (batches `101–104`, `201–205`,
  `301–307`), the OS surface, save and resume, Quippy's offers (notes back, ghost-text,
  summaries), the shift clock, Redding's onboarding card, and Quippy's one-screen
  introduction. Status by phase: `planning/roadmap.md`.
- **Not settled:** nobody has yet been tempted by Quippy in a playtest. The clock's numbers
  and the onboarding need a person's run.
- **Next:** sprint C's puzzles, `planning/sprint_c_pressure.md`. Then the `map` graph and
  reference corruption.
- **Decisions of record:** `planning/amber_build_decisions.md` up to phase 4, then each
  sprint's own file (A-, B-, C- and O- numbers).

## 5. Working with this collaborator

Direct, analytically rigorous, low tolerance for filler, hedging, or false consolation.
Dense engagement; state decisions rather than asking permission for obvious ones; flag
genuine forks; lead with the load-bearing point. Do not pad.
