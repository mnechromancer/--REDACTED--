# Sprint B — temptation (started 2026-12-21)

Quippy offers what the player is actually missing. Voice per the owner's rulings:
bright office helper, short and plain. Every choice of the owner's goes on a card.

## Landed

- **Notes back.** At 16:00 the station destroys the scratchpad; Quippy keeps the last
  shift's notes (`session.kept`). On a later day, when the player types `note`/`notes`
  on an empty pad, it arrives: "I saved your notes from yesterday." with the count, never the lines.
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
  grey word is the lure where one is authored. The second playtest saw it; B-7 closes it.

- **B-7 — at low the ghost guesses from any letters** (owner's card, 2026-12-21, "Guess
  from any letters"). It draws on a fixed list of office words plus the mounted
  consignment's, by the field's type, in an order that never looks at the truth. So its
  appearing says nothing about a guess, and it is often wrong. A wrong one accepted is a
  wrong fill: struck, 2.5 times the field's weight (5 of the 10 to breach on a weight-2
  field). B-5 stands. Mid and high are unchanged.

- **B-6 — asking for a summary is the touch** (`quippy:sum:<item>`, weight 1, once per
  record; shown again free). Same shape as B-1: it fills nothing and still forecloses
  the true ending. The offer itself costs nothing.

- **B-8 — Quippy sells by being useful** (owner, 2026-12-22: stop patronising, and get used
  "without [the player] knowing something's wrong"). Until it has been used it never grades
  the player, never mentions AMBER, cost or effort, and never says it already knew.
  - First contact is one screen. It says what the next blank is asking for
    (`quippyAsks.ts`, one phrase per field) and offers to show the result. The word and its
    source wait for the click. Looking is free, as before; "use it" is the touch.
  - At low the true word is shown with the record it stands in. A lure has no source, and
    past low there are no sources at all. That is the fair tell.
  - After a fill it offers the next blank, by the same phrase.
  - The forced-entry glitch starts at mid, and its own card prints exposure only once there
    is some. AMBER's side is unchanged: UNCITED, `NO CITATION ON FILE`, the index.
  - The per-lure lines are now two short sentences each. Same arc: "I'd go with", "we", "ours".

## Second playtest (2026-12-21, build dcc0eb0)

An agent played all three days to the true ending: 23 of 23, no Quippy touch. **It was
not blind.** This repo's `CLAUDE.md` was loaded into its context, so it knew the taint
rule before it started. The gate (does the player want to accept, and can they name the
cost) is **not answered**. A rerun needs an agent started outside this repo, or a person.

Reported by the tester, then reproduced in Chromium and fixed (2026-12-21):

- Re-citing a staked span while a field is prepared now selects it (it drew E21 before).
- Every reject names the field it judged, and the panel says which record is on screen
  while another record's field is held. The pin itself is by design and unchanged.
- PREPARE hands the keyboard to the command line. Off the line, letters fired hotkeys.
- The workspace list scrolls by itself. The held field, WORD and INITIATE stay in view.
- `> [!quote]` and `> [!warning]` are record text in the main column; only a plain `> `
  is Halloran's margin note. Slots render inside all three (302, 303, 000).
- `status` counts the same fields as the header: scheduled ones, not the self-file's.
- `xref <n>` scrolls to the line it staked and marks it.
- A commit that fills the same word elsewhere says so (`ANNEX — ...`).
- Panel notes corrected for inference fields and for the self-file.

Still open from that playtest:

- 000 states the rules outright on day 3, and nothing before it says what help costs.
- `diff` pairs directory rows badly (sprint C needs `diff` anyway).
- A reload forgets the numbered `xref` list and skips the rest of the 0400 report.
- `docket` overflows the log.
- Copy: 000 says "win condition".

## Third playtest (2026-12-21, build 0afa95c)

A fresh agent with no repo, memory or planning docs reached the true ending: 23 of 23, no
Quippy touch. Blind to the game, but its brief asked about offers of help and what they
cost, so its refusals are weak evidence. **The gate is still open.** Next: one run with a
neutral brief.

Fixed after it (reproduced in Chromium first):

- The terminal is inert while the overlay is up. It took commands behind the blur.
- Quippy no longer offers a fill on a field already on a citation, and each day opens on
  the new consignment, so the morning offer is for a real blank.
- `next` goes on to the next scheduled record with an outstanding field.
- After a commit the cursor is on the record's next blank, or on the word just restored.
- A finished day says so: `QC — ... end closes the shift.`
- `prepare` is a typed verb. The boot screen says what the pointer is for.
- Citations already used fold behind one line (`used` on the staked span, day state).
- 000: no PREPARE on a field nothing grounds; `ls` says NOT SCHEDULED, with no count.
- A wrapped year ("1969.") is prose. Log lines wrap short of the mascot.
- The ending no longer says every citation was drawn by hand.

What it said about the design (the owner's call, nothing changed): every word can be worked
out, `xref` makes citing nearly automatic, and 1600 applies no pressure, so refusing Quippy
costs nothing. First contact prints the answer to a field the player has not tried.

## Fourth playtest (2026-12-21, build 868077e)

A fresh agent with a neutral brief (no mention of help or cost) reached the true ending:
23 of 23, no Quippy touch. It rated wanting Quippy 0 to 2 out of 10, and `xref` 8. It read
"exposure 0" in the panel as a price on day 1. "The honest path was never hard or slow
enough to tempt me." It never saw the grey word. An AI reads long records at no cost, so
this says little about a tired person, but two runs now point the same way. **The
owner's answer: a shift clock** (card, 2026-12-21; `sprint_c_pressure.md`).

Fixed after it (reproduced in Chromium first):

- `cite` typed after a drag fired the `c` hotkey and submitted "ite". The rest of `cite` and
  `next` is now swallowed, and any other command typed off the line goes to the line.
  Ctrl+C no longer cites.
- A record, message or diff opens at its top. `next`, j/k and a commit bring the field in.
- Letters typed as Quippy lets itself in are put on the command line when it goes.
- Unselected blanks have an edge. Mail is wrapped once. The ending's manifest shows whole
  lines and a scrollbar.

Not a bug: the fill of 303#a3 by the 302 commit is announced (`ANNEX — same entry, also
restored`); the tester missed the line. 000 calls Quippy a paperclip and
the mascot is a diamond of bent wire: ruled fine (owner, 2026-12-21), "still kind of a
paperclip."

## Waiting on the owner

PR 3 merged 2026-12-21; all of this is live.

- Copy read: the 16 digests (`quippyDigests.ts`), the 1968 line (`ANNEX_REPLY`), the
  notes-back and nudge lines.

## Next

Sprint C (`sprint_c_pressure.md`).
