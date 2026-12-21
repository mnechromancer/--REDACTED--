# Sprint B — temptation (started 2026-12-21)

Quippy offers what the player is actually missing. Voice per the owner's rulings:
bright office helper, short and plain. Every choice of the owner's goes on a card.

## Landed

- **Notes back.** At 16:00 the station destroys the scratchpad; Quippy keeps the last
  shift's notes (`session.kept`). On a later day, when the player types `note`/`notes`
  on an empty pad, it arrives: "Looking for these?" with the count, never the lines.
  Once a day, after first contact, never on a breached board. Refusing costs nothing.

- **Ghost-text.** After first contact, Quippy's word greys into AMBER's WORD box while
  an unredaction is prepared (`quippyGhost`). It completes from the candidates the panel
  would offer at this band: at low it waits for a typed letter; at mid and high it fills
  the empty box; at high it can only finish its own word. Tab or the `◇ Tab` chip takes
  it as a Quippy fill. Gone on a breached board.

- **The run read back.** Under each ending, up to two lines from `session.tally`
  (`runReadback`): the field refused most (two or more refusals), and how many times
  Quippy was sent away with nothing taken. Same three endings.

- **Summarize.** With a record open, the panel offers "sum it up": three authored
  lines (`quippyDigests.ts`). Day-1 digests are accurate, day-2 digests wave off the
  odd detail, day-3 digests leave out the sentence that matters. The mascot calls out
  each record once a shift when it is first opened. A test keeps every digest free of
  any word a field is asking for. The copy is a draft awaiting the owner's read.

- **The 1968 reply.** On the true ending the card prints one inbound message from the
  annex records office, dated 1968: "Received. Third copy agrees." Owner's card: "Yes,
  one line, once". Draft copy awaiting his read. `site_41b.md` records the exception.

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

- **B-5 — seeing the ghost is free; accepting it is the touch** (owner's card,
  2026-12-21, "Only accepting it counts"). Known cost of the ruling: at low exposure a
  player can try first letters, read the grey word, and still cite it by hand on a clean
  run. The word alone commits nothing (the span must still be found), and past low the
  grey word is the lure where one is authored. Watch for it in the second playtest.

- **B-6 — asking for a summary is the touch** (`quippy:sum:<item>`, weight 1, once per
  record; shown again free). Same shape as B-1: it fills nothing and still forecloses
  the true ending. The offer itself costs nothing.

## Waiting on the owner (cards)


## Not started

The second blind playtest (the sprint's gate).
