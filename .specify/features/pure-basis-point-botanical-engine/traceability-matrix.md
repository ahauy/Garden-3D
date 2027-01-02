# Traceability Matrix — `US-SIM-01`

| Business Goal | BR / ASM | REQ | Story / AC | Planned Test Case |
| --- | --- | --- | --- | --- |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-004`, `BR-SIM-001` | `REQ-SIM-001` | `US-SIM-01` AC-1 | `TC-SIM-01` (basis-point math & L1 exports) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-005`, `BR-SIM-002`, `ADR-002` | `REQ-SIM-002` | `US-SIM-01` AC-1 | `TC-SIM-02` (SplitMix64 BigInt PRNG determinism & 64-bit bounds) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-004`, `BR-SIM-003`, `ASM-SIM-001` | `REQ-SIM-003` | `US-SIM-01` AC-2 | `TC-SIM-03` (5 canonical soils, static `phTenths` & formatted `pH`, invalid soil rejection) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-003`, `BR-GLOBAL-005`, `BR-SIM-004`, `ASM-SIM-002` | `REQ-SIM-004` | `US-SIM-01` AC-1 | `TC-SIM-04` (batch limits: `<=100` cmds, `10`-min multiple, `<=10,080` min, `<=16` slots) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-004`, `BR-SIM-003`, `BR-SIM-008` | `REQ-SIM-005` | `US-SIM-01` AC-2 | `TC-SIM-05` (`plant` command guards + suboptimal soil allowed + scenario `allowedSpeciesIds`) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-006`, `BR-SIM-008`, `ASM-SIM-003` | `REQ-SIM-006` | `US-SIM-01` AC-2, AC-3 | `TC-SIM-06` (`water`, `fertilize`, `treat_pests`, `adjust_light`, `harvest_or_clear` commands) |
| `OBJ-001`, `OBJ-002` | `BR-GLOBAL-004`, `BR-SIM-005` | `REQ-SIM-007` | `US-SIM-01` AC-1, AC-2 | `TC-SIM-07` (5-factor + Microclimate tick dynamics & integer clamping) |
| `OBJ-001` | `BR-GLOBAL-004`, `BR-GLOBAL-006`, `BR-SIM-005`, `BR-SIM-006`, `ASM-SIM-002` | `REQ-SIM-008` | `US-SIM-01` AC-2 | `TC-SIM-08` (all 9 `primary_cause` triggers + deviation & tie-break precedence) |
| `OBJ-001` | `BR-GLOBAL-006`, `BR-SIM-006`, `BR-SIM-007`, `ASM-SIM-002` | `REQ-SIM-009` | `US-SIM-01` AC-2, AC-3 | `TC-SIM-09` (Health transitions, recovery, single-open `StressEpisode` dedup, cause switch, `replanted`/`died`/`recovered`) |
| `OBJ-001` | `BR-GLOBAL-007`, `BR-SIM-007` | `REQ-SIM-010` | `US-SIM-01` AC-2, AC-4 | `TC-SIM-10` (Growth `seed..mature`, pause on stress/wilting, cease on dead, permanent `matureUnlocked`) |
| `OBJ-001`, `OBJ-002` | `BR-SIM-001`, `ADR-002` | `REQ-SIM-011` | `US-SIM-01` AC-1 | `TC-SIM-11` (deep immutability, bit-identical replay, `<100ms` 16-plant 7-day benchmark) |
| `OBJ-001`, `OBJ-002` | `05-quality-and-gate0.md` §1 | `REQ-SIM-012` | `US-SIM-01` AC-1..4 | `TC-SIM-12` (100% branch coverage on `packages/sim-engine/src` + boundary lint) |
