# Changelog — `pure-basis-point-botanical-engine` (`US-SIM-01`)

## v1.0 (2027-01-01)

- Gate 1 domain baseline signed off (`REQ-SIM-001..012`, `BR-SIM-001..008`, confirmed `ASM-SIM-001..003`).

## v1.1 (2027-01-01)

- Documented PRNG API refinement (`REQ-SIM-002` / `[SPEC-001]`): `nextRngState` split into explicit `normalizeRngState(state)` and `nextRngValue(state)` alongside `nextRngInt(state, min, max)` per `spec.md` §1.
- Implementation complete via `implementation-orchestrator`. Slices: `2`. Review: `APPROVE` after `1` scoped fix pass (`2` rounds, `0` Critical/High/Medium/Lean open). Feature README indexed at `docs/features/pure-basis-point-botanical-engine/README.md`.

