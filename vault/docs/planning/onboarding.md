# Onboarding — Redding's card

The owner, 2026-12-22: "we're gonna need a HARD onboarding and tutorialization pass." This
overrules `reset_v3_intake.md` §5.1 ("no tutorial", "the mail is the tutorial") and the
line in `manpages.ts` that `man` is the only tutorial voice.

## What was wrong

Six Haiku agents played the opening as six kinds of new player, up to 60 actions each
(2026-12-22, build 544e3a8). Blanks restored on a citation: 0, 0, 1, 1, 1, 3. The first came
at action 27, 46, 53 and 55. Both players on 0 took Quippy's fill, and one thought that was
the way to play. What they shared:

- nobody was told the job in plain words
- `E11 … does not match the held word` did not say whether the word or the citation was wrong
- typing went to the wrong box, and a refused word stayed in the box under the next one
- INITIATE was grey with no reason, and moved when a citation was added
- "(object)" after the field's name was taken for the answer
- a 60-minute charge came without warning

## What was decided

Four designers (practice record, guided first blank, interface only, supervisor's messages)
gave one answer between them: guide the real first blank, and fix the interface under it.

- **O-1 — the card.** Redding's index card, taped over the right-hand panel, gives the one
  next step through the first two restored blanks of day 1: the first by reading a shelf
  volume, the second by searching. It then stays up for the rest of day 1 with what to try
  when a search goes nowhere, because retests stalled on the third blank. Copy and logic: `src/lib/card.ts`.
- **O-2 — it is Redding's, not AMBER's.** AMBER still volunteers nothing (invariant 3). The
  card may name the first source (REF-01) and where on the slip to look. It never gives a
  word, and no line of it, of AMBER or of the mail warns about Quippy. Tested.
- **O-3 — worked out from the screen, not from a script.** `cardStep` is a pure function of
  the terminal's state, so wandering, reloading or skipping ahead cannot leave a wrong card.
- **O-4 — optional and once.** "take it down" leaves a tab to put it back. Finished or taken
  down, it stays down on later runs (localStorage `site41b.card`, outside the run's save).
- **O-5 — Quippy's button waits until it has introduced itself.** It used to be there from
  the start, and first-timers took its fill before they knew the job. `quippy` typed on the
  line still works.
- **O-6 — plain words in AMBER.** Login states the job in three lines. Refusals say what was
  wrong and what it cost. INITIATE says what it still needs and does not move. `help` is the
  procedure first. "Forge", "stake" and "held" are gone from the screen; code keeps them.

Interface fixes under it: the WORD box says when it has the keyboard, ESC leaves it, a
command typed in it runs as a command, a refused word goes when new evidence is cited, a drag
that cuts a word takes the whole word, and the panel's commit controls stay at the bottom.

## The retests

| | Blanks restored (range) | First blank at action | Took Quippy's fill |
|---|---|---|---|
| Before, six players | 0 to 3 | 27 to 55, two never | 2 |
| First build of the card, the same six kinds | 1 to 4 | 13 to 26 | 0 |
| After fixing what they hit, three players | 2 to 3 | 11 to 17 | 0 |

These are Haiku agents told to play a type of person. They do not get bored, and they are
weak evidence on whether a person enjoys it. Fixed from them: a line cited before PREPARE now
comes ticked, ENTER no longer unticks it, a citation from the field's own record says it does
not count, the header counts today's blanks, `ls shelf` prints titles, the command bar can be
clicked. Not yet played by a fresh player: the
titles, the clickable bar, and the card after the second blank, which came out of the last retest.

## Open

- **First contact is long.** Four or five `continue` clicks land right after the first solved
  blank. Several players called it patronising and one put the quit point there. The lines are
  the owner's, so they were left.
- SCP-41B-104's `triplicate` is the hardest of day 1: searches on nearby words miss REF-03.
