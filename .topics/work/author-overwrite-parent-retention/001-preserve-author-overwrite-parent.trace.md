# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.project.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/coordination/project/tiinex.project.v1.schema.md)
  - Created At: 2026-10-03 22:13:35
  - Trace: [001-1-3-tiinex-tooling-project.trace.md](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
  - Origin:
    - [browse + git](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
- Current
  - Current Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-05 19:11:40
  - Authors: Anchor (bounded session)
  - Why: Consumer-reported semantic Parent loss on otherwise qualified overwrite
  - Summary: Preserve declared Parent during common author overwrite
  - Status: ready/local

---

# Preserve declared Parent during common author overwrite

## Objective

Correct the consumer-reported loss of a declared Parent and corresponding integrity witness on ordinary existing-path overwrite when the caller omits Parent selection. Preserve the predecessor's semantic continuity without weakening the prior recoverable transaction fix. Treat source and consumer confirmation as distinct release gates.

## Done Criteria

- Reproduce the reported silent Parent loss on Core 0.60.0 with a disposable qualified artifact and exact runtime digest, distinguishing the full consumer content composition from the available test composition.
- Existing exact-path overwrite without explicit Parent flags derives its Parent from the predecessor's declared relationship, not continuation-state. Qualified locally recoverable Parent declarations and matching integrity witnesses survive preflight and apply. A genuinely parentless predecessor remains parentless. Missing, changed, external or otherwise non-recoverable Parent material fails closed rather than silently dropping/rebinding an edge.
- Keep existing explicit Parent/source qualification and transaction recovery paths; new artifacts retain the existing continuation-state default. Preserve all predecessor bytes on preflight and rejection. Do not equate explicit authoring flags with qualification of a project-wide lineage change.
- Execute focused and related source regression, test a manufactured recovered runtime, preserve original external feedback and receipts here, and keep release/consumer acceptance separate.

## Scope

Core common portable authoring and its CLI help/test surfaces only. This is a follow-up to [prior transactional authoring correction](../author-overwrite-integrity/001-preserve-qualified-author-overwrite.trace.md), not a claim that the original physical-loss correction failed. Forge's separate missing Feedback creation renderer report remains a capability gap, excluded from this corrective release. No change to canonical schema semantics, bridge, Native, project content, or explicit lineage-maintenance policy. Do not create a new Workspace or remote mutation.

## Dependencies

Existing Tiinex Tooling Project, exact Core source commit cad9cc176dac00288f4bd71084c2d7f56b3923e5, qualified Native content, previously published Core 0.60.0 runtime, existing author transaction and schema qualification. Original [Forge feedback](results/forge-feedback-original.txt) preserved byte-identically as external source, not adopted as an accepted canonical Feedback or Handoff. Local implementation is a review candidate.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-1-3-tiinex-tooling-project.trace.md](https://github.com/Tiinex/business/blob/b9721ff160c2eb31979ecf7bdff3fc4dd3711217/.topics/initiatives/001-1-3-tiinex-tooling-project.trace.md)
  - Value: YlMb1HXKR832_oAFuyIni3y_5gPLlNkz5kZKNhX02XA

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: MZPl9ZcI0MmtQ2VfsRFgApY1hQNF3EFsRXXEMhcEMc4