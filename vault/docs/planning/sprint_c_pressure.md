# Sprint C — pressure and puzzles

Two AI playtesters finished sprint B's build without wanting Quippy: the honest path was
never slow enough. The owner's pick (card, 2026-12-21): **add a shift clock.**

## Built: the clock (`src/lib/clock.ts`)

- **C-1 — AMBER work takes station time; Quippy's takes none.** 0400 to 1600 is 720
  minutes. Opening a record costs its length at 6 words a minute, rounded to 5, once a
  shift. `xref <word>` costs 10, a refused commit 30. Free: a commit that lands, staking,
  reopening, mail, notes, `man`, the readouts. `ls` prints each record's cost.
- **C-2 — running out is not a failure.** Work begun before 1600 finishes. After it AMBER
  refuses new reading, searches and commits (E40, which does not judge the word), and the
  player types `end`. Mounted records stay mounted, so outstanding fields carry over. The
  workspace and the day's reading do not. There is no last day.
- **C-3 — Quippy is still open at 1600.** Its panel and grey word work after hours, and the
  mascot says "I'm still open!" once. Draft copy, not yet read by the owner.
- **C-4 — it is time, not a stability resource** (invariant 1). Exposure never reads it.
- Records something else puts on the desk are free: the 0400 mount's first record, and the
  one Quippy opens at first contact.

## Where the numbers sit

From `clock.test.ts`, which plays the real corpus through the timed verbs by AMBER alone:

| Operator | Day 1 | Day 2 | Day 3 | Finishes |
|---|---|---|---|---|
| Goes straight to each source, no mistakes | 1110 | 1135 | 1440 | day 3 |
| Reads the day's records and the whole shelf first, no mistakes | 1315 | 1340 | 1600 | day 4 |

SCP-41B-000 is about four hours of day 3 once its last sections open. `WORDS_PER_MIN`,
`SEARCH_MIN` and `REFUSAL_MIN` are the three numbers to tune, and **only a person's run can
tune them.** If the owner hates it, it comes out: nothing else depends on it.

## Known

- Summaries save no time: the record is already open, and paid for, when Quippy offers one.
- Days after the third mount nothing new and bring no mail.

## Open in this sprint

The directory discrepancy (needs `diff`), one field built from three weak spans, and the
wrong shelf volume (proposed for day 4 or later, not ruled).
