# Roadmap — v3

Authority: `reset_v3_intake.md` (the plan) + `amber_build_decisions.md` (the decisions).
Prior roadmaps (the v1 epic/milestone table, the v2 phase ledger) live in git history and
`archive/`; the v2 phase record is preserved in the decisions log.

## Phase ledger

- **Phase 0 — decisions + docs consolidation.** §7 A–D answered; the doc set collapsed to
  one live spec per concern + `archive/`; `CLAUDE.md` rewritten. ✅ *done 2026-07-04.*
- **Phase 1 — the frame's engine.** `collection: local | inbound` + `day`; day-gated
  reachability (the tray is open — seed-plus-closure retired); the 4 PM transmittal
  turnover (`end`); `note`; the mail store + `mail`; first contact retargeted to the
  first honest commit (v3-C, pulled forward). ✅ *done 2026-07-04 — 164 tests, corpus/
  check/build green; details in the decisions log.*
- **Phase 2 — the opening.** Boot/login rewritten to the receiving station (Site-81C,
  temp credential, standing notice, points at mail); day-1 mail points at the cover slip
  and the shelf; the real shelf (REF-01…06) + day-1 batch (SCP-41B-101…104, truths
  Euclid → Halloran → memetic → triplicate, each grounded in one shelf volume); the
  self-file re-authored to ride the batch (day 1, "title withheld" on the manifest);
  first-contact beats tuned to the shelf flow. **v2 corpus (001–009) retired.**
  ✅ *done 2026-07-05 — then hardened by the first live playtest (2026-07-06): the
  citation workspace + pinned PREPARE/INITIATE unredaction verb, case-insensitive
  commit, the one-screen terminal, Quippy's forced-entry glitch, and the GitHub Pages
  deploy pipeline (tests gate every publish). 169 tests; both playflows (blank-first,
  evidence-first) verified live. Records in the decisions log.*
- **Phase 3 — the OS.** `ls` / `man` / `status` / `log`; the concordance (`xref`/`grep`
  over reachable rendered text, forgeable hit spans, `xref <n>` jump-and-forge); `diff`;
  `verify` as transmittal QC. ✅ *done 2026-07-07 — 223 tests, check/corpus/build green;
  built orchestrator-worker via the standing `.claude/agents/` definitions (`agents.md`
  §6, new this phase); stories + decisions P3-1…P3-12 in `sprint_03_the_os.md`; review
  sealed the pre-existing struck-slot truth leak. Records in the decisions log.*
- **Phase 4 — content: the context puzzles.** Day 2–3 batches; the directory-discrepancy
  puzzle; winnable inference slots; patterns 2–6 (`reset_v3_intake.md` §6); the new
  registry seeds. ✅ *done 2026-07-13 — the winnability proof extended to inference
  BEFORE content (S1: `inference-winnable` build check + play-faithful winnable-test
  path); twelve new entries (201–205, 301–307 incl. the 307 enclosure), keys
  `stack-five`/`sixth-gallery` live, day-2/3 mail (Ferro debuts), per-lure band copy +
  the F2 wipe-crossing greeting (fires day 3, P4-5). S2/S3 ran as parallel opus
  subagents (P4-3), S4/S5 amber-voice, S6 invariant audit clean (two should-fixes
  landed: duplicate-forge announcement, F2 predicate extracted + tested). 251 tests;
  decisions P4-1…P4-6 in `sprint_04_content.md`.*
- **Playtest fixes + sprint A — the floor.** A blind playtest (2026-12-18) and its
  fixes (sealed self-file sections, Quippy's rationed uninvited returns, the ending at
  `end`, the assisted-complete breach); then sprint A of the next-phase plan: save and
  resume across a reload (there was no save — every store was module memory), command
  recall + Tab completion, `docket`, citation slips + the ending's manifest, notes shown
  on their record, the 04:00 report screen. ✅ *done 2026-12-21 — 325 tests; honest and
  assisted runs driven through the built UI with a reload at each point; decisions
  A-1…A-6 in `sprint_a_floor.md`.*
- **Phase 5 — Quippy's widening.** Ghost-text, summarize, batch fill, memory-across-the-
  wipe; band tuning over the day structure.
- **Phase 6 — the graph.** `map` — the wiki-graph as a first-class AMBER tool.
- **Phase 7 — reference corruption.** Quippy fills rewrite the cited references so the
  corpus closes over the lie (`design_note_quippy_corruption.md`) — the largest engine
  change; last.

## Status

| Phase | State |
|---|---|
| 0 — Decisions + consolidation | ✅ done (2026-07-04) |
| 1 — Frame engine | ✅ done (2026-07-04) |
| 2 — Opening | ✅ done (2026-07-05) |
| 3 — OS | ✅ done (2026-07-07) |
| 4 — Context-puzzle content | ✅ done (2026-07-13) |
| Playtest fixes + sprint A (the floor) | ✅ done (2026-12-21) |
| 5 — Quippy's widening (sprint B) | built and live 2026-12-21; batch fill unbuilt; playtest gate open |
| Sprint C (pressure) | shift clock built 2026-12-21, puzzles open |
| Onboarding (`onboarding.md`) | built 2026-12-22: Redding's card, plain refusals; needs a person's run |
| 6–7 | horizon |

Each phase ends playable. Update this table at each phase close; record decisions in
`amber_build_decisions.md` as they land.
