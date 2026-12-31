# Slice Plan: L1 — Data Core (`l1-data-core`)

| Slice | Layer | REQ / BR Covered | Depends On | Parallel-Safe With |
| --- | --- | --- | --- | --- |
| `SLICE-L1-01` | Shared Contracts & Pure Domain Boundary (`L1-T01`) | `REQ-L1-001`, `REQ-L1-002`, `REQ-L1-003`, `BR-L1-001`, `BR-L1-002` | Step 3.5 Scaffold (`T001`) | none (upstream workspace dependency of `apps/api`) |
| `SLICE-L1-02` | Data, Migrations & Audit Security (`L1-T02`, `L1-T03`) | `REQ-L1-004`..`REQ-L1-008`, `BR-L1-003`..`BR-L1-008` | `SLICE-L1-01` | none |
