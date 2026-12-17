# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-16 23:23:03
  - Trace: [001-preserve-original-material-in-core.trace.md](001-preserve-original-material-in-core.trace.md)
  - Origin:
    - [relative](001-preserve-original-material-in-core.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-16 23:24:11
  - Authors: Anchor
  - Summary: Reproduction, byte fidelity, coexistence and delivery rework evidence
  - Status: ready/local

---

# Original material roundtrip and Collector reuse

## Supported Claim Or Question

- Supported Claim Or Question: Can Core preserve exact original material independently of previews and let a host or custom Collector reuse it without disturbing an existing Workspace?
- Evidence Role: Independent reproduction of Site's report and local Core candidate qualification; delivery rework after Sigma rejected the first carrier for unclear Handoff and missing owner-local work ancestry.

## Provenance

- Known Source: [Site Anchor's original asset fidelity brief](001-1-site-asset-fidelity-brief.md); original Capture `tiinex-cultivation-evolution-001.zip` (48,205,737 bytes, SHA-256 e19d507fe7c1e93b0f53f7aa48edc6d8b9898196a912eba49d09c564b05f0eac); Core product 0.1.1 baseline Git tree 7a1e45d6056c8803a25233801c967c039508534f. Previous delivery `tiinex-cultivation-evolution-004-anchor-to-sigma.handoff-package.zip` SHA-256 d681e82610bea6c6eebe7052dce7a04478b835c4f7c4c14b7133698bd70ea815 was rejected by Sigma on delivery grounds, not accepted or landed.
- Preservation Basis: Maintained implementation and tests below; original Site brief copied without changing its bytes; original Node test receipts preserved. The new Task records the work during rework rather than backdating its creation. Original Capture remains separately supplied operator material, not duplicated in the product repository.
- Provenance Limits: Linux Node 22.16.0 local source execution; real browser test blocked by environment. Simulated populated project and racing writer are a bounded Node composition test, not proof of Chrome's live publication behavior. Site's Chromium results are reported by Site, not independently rerun.

## Evidence Material

- original-defect
  - Material: [Site finding](001-1-site-asset-fidelity-brief.md).
  - Material Kind: Original consumer report and independent local reproduction.
  - Description: 340 original files; 175 exact, 133 image data URLs incorrectly written as text, 32 assets omitted. Further probes found loss of empty files, invalid UTF-8 and BOM. App baseline 113/113 tests passed despite this Core defect.
- implementation
  - Material: [Archive adapter](../../../src/adapters/archive/archive.adapter.js), [tree export](../../../src/export/tree.bundle.js), [material helpers](../../../src/material/material.bytes.js), [public exports](../../../src/public/index.js), [roundtrip tests](../../../test/material-byte-roundtrip.test.mjs).
  - Material Kind: Maintained Core source and regression tests.
  - Description: `materialByteReference`, `matchesMaterialBytes`, `readMaterialBytes`, `createMemoryMaterialStore` provide small runtime-local byte identities and explicitly host-owned custody. `materializeArchiveFiles(files, { materialStore })` retains raw references for records/assets/descriptors; `buildWorkspaceTreeExportBundle(workspace, { materialReader })` reads and verifies exact bytes. Async custody can prepare a scoped synchronous reader for export. Text projection hash distinguishes unchanged decoded text from deliberate edits. Missing or mismatched bytes are not silently replaced by preview. No implicit external fetch or write, no new persisted schema. Local hash does not establish provider-originality or logical identity. The optional in-memory store is not a production persistence policy.
- qualification
  - Material: [Full Core regression](001-1-core-regression.txt), [focused material and coexistence tests](001-1-material-tests.txt), [App integration trial](001-1-app-integration.txt), [changed source SHA-256](001-1-source-identities.txt).
  - Material Kind: Actual retained execution receipts and exact candidate source identities.
  - Description: 981/981 Core tests, 11/11 material tests; 340/340 Capture file members exact by path and SHA-256. Domain-neutral cases include empty files, binary, nested ZIP, invalid UTF-8, BOM, deliberate edits, missing bytes and custom Collector input. Eight pre-existing files in a simulated populated project remained byte-identical; a competing late-created user file was preserved and stale write rejected using the existing Core author transaction. Byte helpers themselves do not write to the Workspace.
- integration-boundary
  - Material: [App trial](001-1-app-integration.txt) and the implementation above.
  - Material Kind: Consumer integration observations and remaining work.
  - Description: Site/App must carry rawMaterial references through Open/Merge including the selected Workspace descriptor; provide scoped store/reader at import/export seams and disclose unavailable custody on restoration or eviction. The injection trial preserved 340/340 files, but descriptor reference was lost (the sample's plain UTF-8 survived). One legacy App test expects preview text export (112/113 with candidate); Site should adapt this expectation and remove the temporary export guard only when complete and explicit partial export work. Chrome may reuse helpers without replacing its source-specific acquisition, reconciliation, recovery or publication. `.topics/conversations` is a natural Chrome destination, not a universal directory. Existing files, descriptors, Git state, previous material and unrelated user edits must remain untouched. Deliberate updates within authorized scope remain possible. Generalized Collector placement/lineage and durable contract require separate review.
- delivery-rework
  - Material: Sigma's rejection in the current conversation and supplied silent screen recording `20261216-2254-08.0451547.mp4` (operator-held source).
  - Material Kind: Human disposition and observed delivery defect.
  - Description: Sigma rejected the previous carrier because the Handoff was difficult to understand and Core source changes lacked artifacts in their owning Workspace to motivate them. The corrected delivery places Task, Evidence and separately addressed Handoffs in Core; its Task links to the immutable Business Tooling Project. No acceptance or change of source history is inferred.

## Preservation And Fidelity

- Preservation State: Code, original report, actual test receipts, and work ancestry are preserved together in Core. The rejected carrier remains unchanged. Product source changes are identical to the previously tested candidate; authoring of this lineage does not alter those five files.
- Fidelity Notes: Raw material access is host-scoped, not a new semantic Workspace identity or mandatory lifecycle. Preview and original byte identity remain separate. Partial export is legitimate when explicit. No arbitrary global archive limits or earlier speculative hardening changes included.
- Known Losses: No embedded original 48 MB Capture or operator video; exact external material is identified. No mounted React or real Chrome/Chromium candidate verification; persistent custody and general Collector placement contract remain open.

## Interpretation Limits

- Does Not Prove: Human acceptance, published Core version, actual Chrome integration, provider originality, live Git concurrency safety in every host, or normative Collector contract.
- Must Not Be Treated As: Authority to overwrite existing projects, publish remote changes, replace parallel host branches, or mandate a new Collector schema or pipeline.
- Not Yet Used As: Release approval or Task closure. Sigma's review and actual landing, host integration and independent Chrome release audit remain separate.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-preserve-original-material-in-core.trace.md](001-preserve-original-material-in-core.trace.md)
  - Value: 67qqYpzLraBE4p7KKAWUA_Ys0UlsqbpKaVOd7L-W5Ss

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: 0f87-aDjZnCVezVI8wtpxJWsVtv_R-DrP-rnB5PPryI