# Sprint A — the floor (2026-12-21)

First sprint of the next-phase plan that followed the blind playtest. No new content and
no new temptation: it makes the existing three days safe to play and less laborious to
operate. Everything here was checked against invariants 3 (AMBER never volunteers) and 7
(no second persistence channel).

## What landed

- **Save and resume** (`src/lib/persist.svelte.ts`). The build had no save: a reload
  booted day 1. The run now autosaves to localStorage and is *offered* at the login
  (`RESUME SHIFT · DAY n`, or begin a new term, which erases it after a second press).
- **Command recall and completion.** Up/down walk the shift's typed lines; Tab completes
  (`src/lib/complete.ts`).
- **`docket [record]`** — the worksheet: every mounted field and its state.
- **Citation slips** — `log <field|record>`; the true ending prints the manifest.
- **Notes on the record** — `note` marks the open record; `notes` lists them.
- **The 04:00 report** — a typed screen each morning in place of four log lines.
- **Fixes:** a margin note runs beside the prose that follows it (the day-1 self-file no
  longer opens on empty space); Quippy's introduction holds its height (the continue
  control stays put); nothing behind an ending answers the keyboard; ENTER stakes a
  selection, and `man cite` says how to make one.

## Decisions

- **A-1 — a save is the page surviving a reload, not the station surviving 16:00.** It
  is a copy of the stores as they stand. The wipe runs on the stores first, so a save
  taken on day 2 holds no day-1 notes, stakes, log or recall (pinned by test). Nothing in
  the fiction reads it. A reload mid-shift restores that shift's work-product, PREPARE
  pin included; it never restores the overlay open, and it keeps the struggle ration.
- **A-2 — recall is work-product.** A recalled line is the operator's own words
  (`xref <word>`, `note …`); kept past 16:00 it would be a notepad the wipe cannot reach.
  `clearWorkspace` takes it.
- **A-3 — completion has two vocabularies:** command names and designations `ls` would
  list. Never an `xref` operand, never a value, never an undelivered record, never the
  name AMBER holds no page for.
- **A-4 — the docket prints states, not words and not sources.** A field inside a sealed
  section is not on it.
- **A-5 — a slip stores record text only.** The spans that grounded an accepted commit
  are kept on the overlay entry (`cited`, `day`) and printed clipped to a window around
  the word. This presses invariant 7 lightly: *which* span the operator chose survives
  the wipe. It is prose from a record that is still mounted, attached to a word already
  on the board, so it carries nothing forward that `xref` would not return. Flagged for
  the owner's ruling; cut `cited` from the save and the slip falls back to "CITED COMMIT".
- **A-6 — the morning is a screen.** `endShift` composes a report; `App` types it. The
  log lines stay (a reload during the screen lands on them). Quippy's good-morning comes
  after it.

## Left for the owner

- ~~The Quippy voice read.~~ Ruled 2026-12-21: **the bright office helper**. Low band is
  chirpy and eager; the cheer holds through mid and high while the content turns ("we",
  then "ours"). The struggle, morning, held-word and no-lure mid lines are rewritten to
  it, then cut short and plain on the owner's note (a popup, not a monologue; no
  clause-stacking, no literary verbs). Sprint B's offers are written the same way. Still the owner's: first-contact beats one to
  five are in the earlier calm register, and beat five's "One click" is true only on a
  summon.
- A-5 above.
- Not rebuilt on reload: the first-contact beat counter and the day-3 continuity
  greeting's spent flag (panel-local). A reload mid-introduction replays it from beat one.
