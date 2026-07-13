# Concept-Key Registry (v3)

Living index of every `concept:` key in the corpus — the propagation/grounding graph's
backbone. **Reset empty for v3** (2026-07-04, `planning/reset_v3_intake.md`): the v1/v2
keys and their carrier tables retired with the old content; the old registry is preserved
in `archive/concept_key_registry.md` for mining. Keys regrow from the Phase-4 content pass.

**The rule, unchanged: coin a key here first.** Never coin one inside an entry and register
it later.

---

## Conventions

- **Key** — the exact `concept:` string: kebab-case, lowercase.
- **Semantics (v3/v2 single-word model):** anchors sharing a key are **co-carriers** — they
  hold the same truth word, propagate together when one is solved, and can contribute to
  each other's inference grounding. (The old escalating mutation-index semantics died with
  the `mutations[]` model; a key now names one shared word-concept, not a ladder of
  readings.)
- **No-orphan rule:** every key wants **≥2 carriers** — a single-carrier key is a
  propagation dead end. Single-carrier keys are allowed only as flagged, temporary state
  while a batch is mid-authoring.
- **Registry entry format:** key, carriers (`SCP-41B-####aY`, `✎` = authored), which
  collection/day each carrier sits in, orphan risk, notes.
- Once the corpus is large enough, replace the manual table with a Dataview query grouping
  `anchors` by `concept`; until then, edit this file alongside each new entry.

---

## 1. Live keys

| Key | Carriers | Collection / day | Orphan risk | Notes |
|---|---|---|---|---|
| `stack-five` | `SCP-41B-204#a1` ✎ (teaching, truth "Sze"), `SCP-41B-204#a2` ✎ (inference, threshold 2, truth "Stack V"), `SCP-41B-305#a2` ✎ (inference, threshold 2, truth "Stack V") | 204: inbound / day 2; 305: inbound / day 3 | none (3 carriers; ≥2 reachable by day 2) | The deep gallery Sze detached to. 204/a2 is the phase's first winnable inference slot: its two clear "Stack V" spans are REF-04's directory line + 205's standing distribution. 204/a1 carries the key as the **day-2 co-carrier** (decision P4-4) so 204/a2's `inference-winnable` gate passes on its own day — the two 204 anchors hold **different** truths ("Sze" vs "Stack V"), so propagation (truth-matched) never mis-fires between them. 305/a2 (day 3) grounds from the same REF-04 + 205 spans; a player who solved 204 first watches propagation carry it. |
| `sixth-gallery` | `SCP-41B-302#a1` ✎ (inference, threshold 2, truth "the Sixth Gallery"), `SCP-41B-303#a3` ✎ (teaching, truth "the Sixth Gallery" — the margin slot "⟦a3⟧ boxes moved up two — nobody signed the move order") | 302, 303: inbound / day 3 | none (2 carriers; the teaching carrier makes `isUngroundable` pass) | The triangulation flagship (pattern 5). Both grounding spans — extract A (1949) and extract C (1974) — live in the enclosure record SCP-41B-307, never in 302's own body (decision P4-2: a slot's file can't hold its own truth, and `corroborates` rejects own-file citations). 303/a3's teaching cite also points at 307. |

*(day-1 teaching slots need no concept keys — their grounding is the shelf, not a
co-carrier.)*

## 2. Candidate keys from surviving canon (non-binding)

Concepts that survived the v3 reset (`site_41b.md` §3) and are likely to want keys when
their carriers are authored. Names here are placeholders, not coinage — re-confirm or
rename at authoring time:

- `the-transfer` — the 1968 custody event; the hinge everything bends around.
- `concordance-program` — Sze's cross-reference experiments; the entity's approach vector.
- `fixative` — the retention-methods thread; citation-as-fixative echoes the transmittal
  model.
- `the-erasure` — new, v3-native: the 4 PM mechanism as it surfaces inside the inbound
  documents themselves (does Site-41B know what it is sending into?).
- `halloran-marginalia` — the predecessor thread across the batch.
- Area-arc seeds (`the-access-road`, `the-claim`, `the-watershed`) — if the area arc
  returns in an inbound batch.

## 3. Sync checklist (per authored entry)

1. Every `concept:` in the new entry exists here already (coined first).
2. Mark the carrier `✎` with its `#aY` suffix, collection, and day.
3. Flag any key left at one carrier; schedule its second carrier in the same batch if
   possible.
