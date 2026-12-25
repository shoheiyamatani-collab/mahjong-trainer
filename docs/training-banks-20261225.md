# Trainer banks (2026-12-25)

This expansion is separate from the site deployment. No persistent record format or existing
hand-authored question ID was changed.

| Mode | Previous public pool | New verified pool |
|---|---:|---:|
| Ukeire MAX | Small priority seed set; 12-item recent window | 1,000 |
| Beginner iishanten | 7 hand-authored questions | 1,000 (7 original + 993 new) |
| Chinitsu waits | Runtime random search, 80-item recent window | 1,000 |
| Seven-shape waits | 19 pattern course (16 basic) | 19 original course + 47-pattern extended course (28 new) |

The two efficiency banks are disjoint after sorting suit blocks, normalizing independent
suit reflections and rank translations, and normalizing honor-count permutations.
All new beginner questions keep all three options at 1 shanten, have a unique global
ukeire maximum with at least a three-tile margin, and do not use a trivial isolated
tile as the answer. Explanations give actual effective-tile sets and counts.
New answer slots are shuffled (331 each). Legacy hand-authored text, IDs and actual
answers are retained; only their on-screen answer-option order is varied.

MAX bank uses existing HARD difficulty thresholds; in addition every tied maximum
ukeire discard must be accepted by the existing grader. 743 questions have one
maximum, 244 have two, and 13 have three. The familiar initial example remains in
the bank. Sessions keep the last 999 hands in memory to avoid repeats, including
across ten-question session resets. Original generators remain available to their
other callers.

Chinitsu intentionally includes a range of difficulties: numbers of waiting kinds
1–9 occur 140/180/260/220/120/54/20/5/1 times. The chosen canonical hands are generated
by removing a tile from all legal four-meld-and-pair complete hands and from seven
distinct pairs, then selecting representatives without rank-shift, mirror or suit
duplication. A separate independent direct meld decomposition checks every answer.

Seven-shape currently teaches three-or-more-sided wait patterns. Exhaustive enumeration
finds 2,406 valid seven-tile ranks with at least one wait, 323 with at least three;
after stripping rank translation and reflection equivalences, 47 structurally distinct
three-or-more-sided forms remain. Do not inflate the 47 with suit swaps. All additional
patterns have a valid two-meld/one-pair decomposition shown for every correct wait.

Generation scripts:
- `scripts/generate-efficiency-banks.ts [target]`: append-only, no truncation of
  existing approved banks; full validation required after generating.
- `scripts/generate-wait-training-banks.ts`: deterministic exact wait enumeration.
- `packages/mahjong-core/tests/expandedTrainingBanks.test.ts`: exhaustive bank/choice
  checks and independent seven-shape and chinitsu decomposition.
