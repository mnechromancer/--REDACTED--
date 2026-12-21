# Sprint B — temptation (started 2026-12-21)

Quippy offers what the player is actually missing. Voice per the owner's rulings:
bright office helper, short and plain. Every choice of the owner's goes on a card.

## Landed

- **Notes back.** At 16:00 the station destroys the scratchpad; Quippy keeps the last
  shift's notes (`session.kept`). On a later day, when the player types `note`/`notes`
  on an empty pad, it arrives: "Looking for these?" with the count, never the lines.
  Once a day, after first contact, never on a breached board. Refusing costs nothing.

## Decisions

- **B-1 — taking the notes is a touch.** It fills no field, so it is recorded off the
  board: `quippyTouched` gets `quippy:notes:d<day>` and `offBoard.exposure` gets
  `NOTES_BACK_WEIGHT` (3). One resource (invariant 1), permanent (invariant 5): the
  true ending is foreclosed even if every field is then cited by hand.
- **B-2 — this is the forbidden channel, on purpose.** Invariant 7 forbids another
  persistence channel and says offering one is Quippy's pitch. AMBER never reads
  `kept`; `notes` on day 2 prints an empty pad whether or not Quippy holds anything.
- **B-3 — only yesterday is kept.** A shift with no notes leaves nothing to offer, and
  an untaken offer is gone at the next turnover.
- **B-4 — the breach endings count times, not fields** ("You took the easy way n
  times"), since a touch is no longer always a field.

## Waiting on the owner (cards)

- Ghost-text: whether seeing the grey word is a touch.
- The 1968 reply after an honest day 3.

## Not started

Summarize (needs authored digests per record, in the owner's register), run-aware
ending text, the second blind playtest (the sprint's gate).
