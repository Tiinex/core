# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-11-01 20:25:12
  - Trace: [001-portable-carrier-qualification-and-session-entry-context-bounded.trace.md](../portable-carrier-qualification/001-portable-carrier-qualification-and-session-entry-context-bounded.trace.md)
  - Origin:
    - [relative](../portable-carrier-qualification/001-portable-carrier-qualification-and-session-entry-context-bounded.trace.md)
- Current
  - Current Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-06 01:19:54
  - Authors: Anchor (ChatGPT)
  - Why: Consumer pilot reproduced exact ordinary member retrieval gap
  - Summary: Read exact ordinary Workspace text members from qualified carriers
  - Status: ready/local

---

# Read exact ordinary Workspace text members from qualified carriers

## Objective

Remove the independently reproduced TowerLab file-access friction: a recipient following a known reference to a small ordinary source file in a verified Workspace archive should not need to implement archive extraction. Keep the existing artifact discovery/lineage model unchanged.

## Done Criteria

- Reproduce `discover-carrier-frontier <carrier> --focus <workspace/path> --read-content --brief` blocking on `towerlab-grounding-01/inputs/01-seed.md` on Core 0.61.0. Use the already observed consumer carrier, not a new operator batch.
- Reuse the qualified package-local Workspace byte provider for exact ordinary member reads; require exact Workspace and relative member path, preserve original byte count and SHA-256, return bounded lossless UTF-8 text with provenance. Reject missing/ambiguous/unsafe paths, invalid text, binary controls and oversized members without partial output or external fallback. No extraction or remote mutation.
- Do not add ordinary files to artifact inventories, lineage, Process topology or authority. Keep existing artifact focus/qualification and no-read navigation behavior; do not allow ordinary file reads to substitute for Process focus. Document the capability in the existing exact-source affordance/help; no new operation or schema required.
- Regression-test positive, negative and separation cases, including exact read from the frozen TowerLab outputs and existing frontier tests. Keep released-runtime, receiver acceptance and publication distinct from local candidate verification.

## Scope

Core portable carrier discovery and its focused CLI help/test surfaces only. Business pilot outcome and cost disposition are owned separately by grounding-validation; no intervention, additional human batch, Native/Role/Process changes or new Workspace. Follow-up to the earlier portable carrier qualification work; this is a distinct source-access defect, not evidence that the earlier corrections failed.

## Dependencies

- Core immutable base `0c83c66803011340362e0b753f2cc82aa7e3bf86`, tree `03e99b959965f2f79cebd39ae6373f56c824971a`; the 609 carried files reconstruct that exact Git tree. Pilot runtime 0.61.0 composition `23d20687701e27b8f92269b44bc3e163de737a443688949fb38bdcd6937bcfd6` contains the exact same discovery implementation.
- Externally retained `towerlab-01-producer-dispatch-completed.zip` and `towerlab-01-receiver-dispatch-v2-completed.zip`; Forge's final report and Business pilot disposition. Recover exact inputs by digest; no consumer source mutation or reproduction in the human's live environment.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-portable-carrier-qualification-and-session-entry-context-bounded.trace.md](../portable-carrier-qualification/001-portable-carrier-qualification-and-session-entry-context-bounded.trace.md)
  - Value: nz9m8aYnt9zGuUqLX6bzEMy16W-ka6PpuBWk3_SkbOo

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: I07KZNvONLsAxGB6kl2hHeNaXOHNR0T5-WB5aho5B4o