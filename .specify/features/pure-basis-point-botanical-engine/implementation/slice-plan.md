# Slice Plan: Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

| Slice | Layer | REQ/BR covered | Depends on | Parallel-safe with |
| --- | --- | --- | --- | --- |
| `SLICE-SIM-01` | L2-domain (Primitives, PRNG, Soil, Types) | `REQ-SIM-001`, `REQ-SIM-002`, `REQ-SIM-003`, `BR-SIM-001..003` | — | none |
| `SLICE-SIM-02` | L2-domain + L5-verification (Tick Evaluation, Dual Lifecycles, Commands, `stepSimulationBatch`, 100% branch tests & `<100ms` benchmark) | `REQ-SIM-004..012`, `BR-SIM-004..008`, `US-SIM-01` AC-1..4 | `SLICE-SIM-01` | none |
