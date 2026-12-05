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
  - Created At: 2026-12-05 19:14:07
  - Authors: Anchor (bounded session)
  - Summary: Implicit overwrite Parent retention — qualification receipts
  - Status: ready/local

---

# Implicit overwrite Parent retention — qualification receipts

## Supported Claim Or Question

- Supported Claim Or Question: Does an exact-path overwrite with omitted Parent preserve the original declared Parent and its integrity witness, or fail closed, without regressing prior transactional authoring?
- Evidence Role: Executed Core candidate qualification following [consumer Parent loss and reproduction](001-1-author-overwrite-parent-loss-reproduction.trace.md); release and consumer acceptance remain separate.

## Provenance

- Known Source: Exact Core baseline cad9cc176dac00288f4bd71084c2d7f56b3923e5, Git tree b27f0a90a351b1dc93b5266efe178ba3b0a1906f, carried Native and Interop OpenAI content, [implementation SHA-256 identities](results/implementation-sha256.txt). Original 0.60.0 runtime independently reproduced; source package version 0.1.1 is not an npm release version.
- Preservation Basis: Qualified portable authoring uses the existing renderer, self seal, local reference check, audit, stage and recoverable transaction. [Bootstrap manufacture](results/test-bootstrap-manufacture.json) and [recovered runtime identity](results/candidate-runtime.json) bind the actual tested portable representation SHA-256 55bc99f027905b45bc4a59dac6984afbc3ef1f9f430b48578f384cf6e9b53eb3, composition SHA-256 9b5eaf90f2101e2b2849ceed308552be1360491e1a7b267066603bc48287e081.
- Provenance Limits: Linux Node 22.16.0. No Windows, remote CI/npm or Forge acceptance execution. A first portable test invocation hit the execution window limit; a fresh complete run produced the preserved successful receipt. No new schema or bridge implementation. Explicit Parent and no-parent flags retain their prior qualification semantics; this is not a general re-parent operation or authority for a graph rewrite.

## Evidence Material

- correction
  - Material: [Common author](../../../src/tooling/portable/adapters/cli/cli.common-author.js), [CLI help](../../../src/tooling/portable/adapters/cli/cli.help.js), [regression test](../../../test/common-author-overwrite-integrity.test.mjs).
  - Material Kind: Maintained Core implementation and regression source.
  - Description: Snapshot exact predecessor before Parent resolution. For implicit existing-path overwrite, recover local Parent through declared relative Trace; parentless predecessor remains parentless. Use exact local Parent snapshot; compare rendered Parent declaration and all non-self integrity witnesses against predecessor before normal qualification. Missing/unavailable or changed Parent, external source requiring explicit qualification, unverified predecessor or unrepresentable witness fails closed. Existing explicit Parent/source/proof path remains available, ordinary new-artifact continuation defaults unchanged, and directory allocation cannot clobber a late collision. No separate validation system or semantic authority introduced.
- executed-regressions
  - Material: [Baseline source](results/baseline-source.txt), [related source](results/related-source.txt), [full validation](results/full-validate.txt), [recovered portable runtime](results/recovered-portable.txt).
  - Material Kind: Raw executable test receipts.
  - Description: Baseline expanded source suite 13/21, eight failing. Corrected source 21/21 focused; 76/76 related; full npm run validate exit 0 with 840/840 tests, portable smoke and embedded bootstrap verification. Recovered portable runtime 19/19, excluding two source-only injected stage/drift cases. Cases include missing/unrelated/self continuation-state, actual Decision and Evidence overwrite, explicit same-Parent control, parentless predecessor, changed/missing/external Parent, rejection, new path default, prior transaction tests. Final source validation and runtime identity are exact for the correction; package manufacture is a separate delivery boundary.

## Preservation And Fidelity

- Preservation State: Code, original external report, governing Task, reproduction Evidence and these receipts preserved together in Core. Original carrier unchanged. No other repository intentionally modified.
- Fidelity Notes: Local implicit recovery is conservative: no guessing external Parent source, historical equivalence or refreshed Parent digest. If exact representation cannot be requalified, require explicit original Parent and qualified source/proof; explicit changed relationships are not silently inferred, and intentional lineage changes require their own applicable qualification. No unrelated descendant rewrites.
- Known Losses: No exact original consumer composition, Windows execution, general concurrent noncooperating editor guarantee, or new Feedback renderer implementation. A structurally valid new artifact alone does not establish semantic predecessor preservation.

## Interpretation Limits

- Does Not Prove: Every historical Parent shape is automatically recoverable, that a new Core version is published, that the Marketplace extension includes the change, or consumer acceptance.
- Must Not Be Treated As: An approved explicit reparent, migration of canonical schemas, remote mutation instruction or change to the prior transaction recovery contract. Forge's separately reported missing Feedback creation renderer remains an owner-review capability gap.
- Not Yet Used As: Human acceptance, release authorization or independent consumer confirmation. Recommend prioritized corrective Core publication after CI, then verify actual published bootstrap and affected Marketplace composition, and repeat consumer regression.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-preserve-author-overwrite-parent.trace.md](001-preserve-author-overwrite-parent.trace.md)
  - Value: MZPl9ZcI0MmtQ2VfsRFgApY1hQNF3EFsRXXEMhcEMc4

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: _m5a-_1DcaoNukT16T4siuC_cpEIpSXAFgGq5nrI0Ic