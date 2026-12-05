# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-05 19:11:40
  - Trace: [001-preserve-author-overwrite-parent.trace.md](001-preserve-author-overwrite-parent.trace.md)
  - Origin:
    - [relative](001-preserve-author-overwrite-parent.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-05 19:13:02
  - Authors: Anchor (bounded session)
  - Summary: Consumer Parent loss and independent reproduction
  - Status: ready/local

---

# Consumer Parent loss and independent reproduction

## Supported Claim Or Question

- Supported Claim Or Question: Does a qualified common-author overwrite without explicit Parent silently discard or rebind a previously declared Parent when continuation-state is absent or points elsewhere?
- Evidence Role: Consumer-reported actual behavior, independent disposable-runtime reproduction and static exact-source inspection. Not an independent acceptance of a correction.

## Provenance

- Known Source: [Forge's original Feedback](results/forge-feedback-original.txt), created 2026-12-05 18:48:46, reporting Core 0.60.0 with runtime SHA-256 6f5555dd5f1a59b7f8cfb510269dab404d1ffbe953aa240f43b4dfd276a22f44. Original consumer revision and exact input digests are recorded in that report. Core master read-only inspection resolved [cad9cc176dac00288f4bd71084c2d7f56b3923e5](https://github.com/Tiinex/core/tree/cad9cc176dac00288f4bd71084c2d7f56b3923e5), Git tree b27f0a90a351b1dc93b5266efe178ba3b0a1906f, byte-matching the carried Core Git tree before edits.
- Preservation Basis: Original feedback preserved byte-identically as non-operative external source; the earlier bootstrap replacement was read via Start, descriptor SHA verified, extracted and oriented ready. The [runtime identity](results/reproduction-runtime.json) has the same runtime SHA as Forge's report but different full composition/content SHA. Disposable Topic and Decision were created with ordinary qualified author and explicit Parent, then continuation-state was removed before reproduction. No actual consumer files modified.
- Provenance Limits: Linux Node 22.16.0, synthetic local qualified fixture, not an exact replay of SimBlockTower inputs or Forge's full runtime composition. Consumer observations are reported by Forge; the independent reproduction is limited to the specific runtime and fixture. No permanent consumer loss established.

## Evidence Material

- independent-reproduction
  - Material: [Original Decision](results/disposable-original.txt), [parentless replacement](results/disposable-replaced.txt), [preflight receipt](results/observed-preflight.json), [apply receipt](results/observed-apply.json), [explicit Parent control](results/observed-control.json), [baseline source regression](results/baseline-source.txt).
  - Material Kind: Exact local fixture bytes and structured execution receipts.
  - Description: `author --overwrite --preflight` returned qualified-preflight, empty Parent path and preserved exact original bytes; normal overwrite returned qualified with empty Parent path, 0 errors/0 warnings and omitted Parent and Parent integrity entry. Explicit original local Parent restored both. New expanded source suite against unmodified implementation returned 13/21 passing, 8 failing, including absent, other, self continuation-state and parentless/changed/unavailable/external Parent controls. This does not invalidate the prior byte-preserving transaction fix.
- cause
  - Material: [Pinned common author implementation](https://github.com/Tiinex/core/blob/cad9cc176dac00288f4bd71084c2d7f56b3923e5/src/tooling/portable/adapters/cli/cli.common-author.js).
  - Material Kind: Static immutable source inspection and locally reproduced behavior.
  - Description: resolveParentReference defaults to lastAuthoredPath or selectedHandoffPath before exact predecessor snapshot; omission in an existing overwrite incorrectly invokes new-creation continuation defaults. Thus absent state drops Parent; unrelated state may rebind it, and self state may cause a path conflict. Audit of the new artifact alone does not establish semantic predecessor preservation.

## Preservation And Fidelity

- Preservation State: Original external Feedback and reproduction receipts preserved together with the governing Core Task. The fixture has no product authority. The original source carrier remains immutable.
- Fidelity Notes: Raw predecessor/replacement Markdown saved as .txt so the containing Core Workspace does not adopt synthetic artifacts as active lineage. Receipt statuses and raw bytes are preserved, not re-sealed.
- Known Losses: No exact original Forge bootstrap bytes or raw consumer run logs from this new incident; composition content differs despite matching runtime SHA. Separate Feedback creation-renderer limitation is reported by Forge, not independently reproduced here.

## Interpretation Limits

- Does Not Prove: Every schema or all possible Parent shapes affected, whole-project data loss, correctness of explicit re-parenting, independent human acceptance, or a published correction.
- Must Not Be Treated As: An approved lineage mutation, source substitution, remote write instruction or Docs schema defect. The Feedback renderer gap is distinct and remains outside this correction.
- Not Yet Used As: A release approval. Until a fixed runtime is independently verified, specify the exact original Parent and verify its witness on overwrite, and preserve a recoverable checkpoint.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-preserve-author-overwrite-parent.trace.md](001-preserve-author-overwrite-parent.trace.md)
  - Value: MZPl9ZcI0MmtQ2VfsRFgApY1hQNF3EFsRXXEMhcEMc4

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: hpjUX-XdeSDo0ZfaFouya-jH96oNLWr_hwCjEBSvYQ4