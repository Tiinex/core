# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-07 23:20:19
  - Trace: [001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md](001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md)
  - Origin:
    - [relative](001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-07 23:20:21
  - Authors: Anchor (ChatGPT)
  - Summary: Measured portable qualification improvements and Core CI regression
  - Status: ready/local

---

# Measured portable qualification improvements and Core CI regression

## Supported Claim Or Question
- Supported Claim Or Question: Can the existing byte qualification and per-root discovery operations run faster without altering qualified material or allowing a cross-root mapping to become mutation authority? Can the four failing Decision-time Guidance tests run without new Native method files?
- Evidence Role: Reproduced local bottleneck, measured before/after operation boundaries, real CI log diagnosis and regression; not installed Windows or hosted release acceptance.

## Provenance
- Known Source: Operator feedback: Qualifying Handoff Package and Replace each around one minute; Replace feedback sometimes delayed 10–15 seconds. Exact complete predecessor SHA-256 074d32e6aa42e73e893693ddd4a0997f0617ccd0d9576b54f1c0bbf1af9cb4cf; supplied Sim Block Tower carrier SHA-256 23541df66dc393302d2b9d8599a56dbd43a9f27365d965f3a098851c28286cab (approximately 55 MB). No external project material retained in candidate. Core CI run 47938536903 job 147045573452, commit 8cbb810a11d8bbf466460c207a259bd33183df43, publish run 47938536950; Native source pinned by existing Core workflows to 8cafc9bf6ecf7c153645af94fda498130ddd5a16. Executed locally on Linux Node 22.16.0 with exact source snapshots and selected content roots; remote CI uses Node 24.
- Preservation Basis: Source and executable regressions accompany this record; timings are compact observations, not bulky raw profiles. Compare actual receipts rather than infer equivalence from wall time.
- Provenance Limits: Linux local operations only, not a measurement of user's Windows host or older embedded runtime after install. CI logs fetched read-only; exact remote CI not rerun. Full local Core validation uses carried Native content, not a reconstructed checkout of the older immutable Native pin.

## Evidence Material
- hotspot-and-correction
  - Material: CPU profile of orientation on supplied carrier attributed approximately 1.7 seconds of 2.6 seconds to portable JavaScript SHA-256. `src/export/package.bytes.js` uses Node builtin crypto where available while retaining the existing portable synchronous fallback. `test/package-sha256-native.test.mjs` verifies digest equality across block boundaries, view offsets, UTF-8, mutable inputs and non-Node fallback. No digest cache or reduced verification.
  - Material Kind: Local CPU profile, source correction and executable regression.
  - Description: The byte hashing algorithm remains SHA-256. The optimization benefits all Node consumers of the shared implementation, not just VS Code.
- measured-operations
  - Material: Three fresh process samples per operation on the same carrier and local inputs: orient before 2543, 2262, 2283 ms; after 911, 913, 990 ms. Validate before 2289, 2411, 2676 ms; after 1026, 891, 1022 ms. Compare local Sim Block Tower source frontier against carried snapshot before 3705, 3392, 3398 ms; after 1597, 1562, 1608 ms. Runtime version probe medians 754 to 617 ms. Compare receipts identical; validate differs in timing; orient differs in timings and runtime navigation coordinates, with findings, Workspace and bootstrap qualification unchanged.
  - Material Kind: Executed comparative local benchmark (medians, not throughput or a formal repeated end-to-end benchmark).
  - Description: Orient median 2.283 to 0.913 s, validate 2.411 to 1.022 s, comparison 3.398 to 1.597 s. Do not extrapolate directly to reported 60-second GUI operations.
- independent-projection
  - Material: Previously 17 independent Core processes, concurrency 3: 7248 ms; new opt-in one initialized runtime: 1413 ms in one paired run on the 17 carried local Workspace roots. Each per-root receipt exactly equals prior independent receipt. `project-workspace-package-sources <roots> --independent-roots --compact` returns separate ordered receipts; test `independent-workspace-package-sources.test.mjs` verifies parity with separate calls, repeated Workspace identity in separate roots, empty root and invalid/duplicate flags. Host rejects ambiguous final identities as before.
  - Material Kind: Benchmark and regression, one mapping sample per variant.
  - Description: Reduces repeated runtime startup, not scope or integrity. No persisted cache or shared identity namespace. Nonready scoped receipts still require inspection. Legacy ordinary projection stays unchanged.
- ci-regression
  - Material: GitHub CI reported 860/864 pass; four failures in decision-time-guidance.test.mjs with ENOENT on Native knowledge-refinement method fixture absent from the pinned test source. Synthetic sealed qualified Topic fixtures now own the selected exact sections and digests, independently of live Native method bytes. All four tests pass locally and still cover exact material, stale/missing selection, preview no-execution and carried artifact guidance. Core CI retains its explicit immutable Native test input.
  - Material Kind: Actual workflow job log and executable correction.
  - Description: This is a test-fixture independence defect, not permission to relax qualification or skip CI tests. No remote action taken.
- validation
  - Material: Core npm run validate exits zero; 867/867 tests, portable smoke and bootstrap check passed. All original carrier Workspaces retained through the subsequent manufacture. Native and VS Code validation results tracked in their respective work areas.
  - Material Kind: Local full validation.
  - Description: No Windows UI acceptance or remote CI/publication result inferred.

## Preservation And Fidelity
- Preservation State: Code/tests and measured compact result preserved in Core; input carrier bytes unchanged. No raw third-party project data carried.
- Fidelity Notes: Keep per-operation wall time, CPU hotspot, actual qualification equality and user-reported latency distinct. Mapping is one paired run; do not claim statistically stable end-to-end acceleration.
- Known Losses: No exact Windows disk/antivirus/host scheduling telemetry, no full clean remote CI run or original older Native pin material in this environment, and no broad performance characterization of all carriers.

## Interpretation Limits
- Does Not Prove: Every Discovery/Replace operation now meets a latency target, exact results on Windows, older carriers automatically gain the new embedded runtime, or official npm/Marketplace qualification.
- Must Not Be Treated As: An integrity shortcut, permission to cache mutation authority, a universal throughput guarantee, or a release authorization.
- Not Yet Used As: final installed Windows performance acceptance; future naturally observed phase timings can identify remaining host/filesystem costs without requiring an extensive manual batch.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md](001-reduce-carrier-qualification-and-independent-workspace-discovery.trace.md)
  - Value: CJ51zSvZHpqLah73cZyn8ElCuhysyyVifwKO-TJNyDw

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: 1MhkmwY0AVpn8U1h9MnZVUmeUL6Q0FkQjkTffAI2SWI