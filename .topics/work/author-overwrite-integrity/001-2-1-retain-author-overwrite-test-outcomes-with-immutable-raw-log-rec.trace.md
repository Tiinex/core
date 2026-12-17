# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-04 23:34:03
  - Trace: [001-2-author-overwrite-transaction-regression.trace.md](001-2-author-overwrite-transaction-regression.trace.md)
  - Origin:
    - [relative](001-2-author-overwrite-transaction-regression.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-17 20:56:26
  - Authors: Anchor
  - Summary: Retain author overwrite test outcomes with immutable raw-log recovery
  - Status: ready/local

---

# Retain author overwrite test outcomes with immutable raw-log recovery

## Supported Claim Or Question
- Supported Claim Or Question: Can the large already-published historical logs be omitted from active context while preserving their results and exact recovery?
- Evidence Role: Receipt compaction after the published Stage 1 checkpoint; not a new test execution or retirement of the governing lineage.

## Provenance
- Known Source: User-confirmed published Core commit 60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc and exact 003 preimage carrier (SHA-256 8ba3a1036940520f7fd53a9810c8fd0ec4ea875dce5bc802c734ffa136e957f6). All selected originals match both the carried member bytes and the GitHub-returned Git blob identity.
- Preservation Basis: Original trace files, executable tests and code preserved. Each replacement receipt names the exact original path, member SHA-256 and immutable Git blob, and retains exact observed outcome summaries including failure labels.
- Provenance Limits: Historical test results only. The original verbose diff and routine successful per-case output are not reproduced here.

## Evidence Material
- compacted-logs
  - Material: The linked historical receipts below.
  - Material Kind: Reduced ordinary text receipts, with exact separately recoverable raw originals.
  - Description: 344298 bytes reduced to 5139 bytes. Earlier Evidence referring to raw logs describes the historical state; the current local members are labeled reduced receipts.
  - [baseline-source.log](results/baseline-source.log) — 64735 → 1424 bytes; [original](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-overwrite-integrity/results/baseline-source.log); SHA-256 `62d3a7f1a2fa99ffbae7672030053a73799a3c80c057f33438baad16dcd2cda7`.
  - [baseline-portable.log](results/baseline-portable.log) — 64750 → 1430 bytes; [original](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-overwrite-integrity/results/baseline-portable.log); SHA-256 `a5de62ff0e5398a5e6782cedf3860fb37823ae4b4c7b224ae2eae81c03034878`.
  - [validate-native.log](results/validate-native.log) — 214813 → 2285 bytes; [original](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-overwrite-integrity/results/validate-native.log); SHA-256 `4f3b2ae317539c7de97f74fb3a6627e728de7c07987e6a88dd4ecea43b1ef565`.

## Preservation And Fidelity
- Preservation State: No trace or test removed within this owner lineage; original raw logs available from the exact published commit and the retained external 003 carrier.
- Fidelity Notes: The full logs must be recovered for raw diagnostic or machine receipt use. No old self integrity resealed or historical claim rewritten.
- Known Losses: Detailed per-case output and verbose diffs omitted locally; historical Git storage is not reclaimed by this commit.

## Interpretation Limits
- Does Not Prove: New test execution, full release acceptance or historical storage reclamation.
- Must Not Be Treated As: Permission to destroy recovery material or rewrite Git history.
- Not Yet Used As: Publication authorization.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-2-author-overwrite-transaction-regression.trace.md](001-2-author-overwrite-transaction-regression.trace.md)
  - Value: ix6ZCDJmenKBvtyVJYtTeEvexxeVQDoe1tPGsX1vmWc

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: mMlUkr1ut3-upkBI-WnBRl506tAGI9n9xGO6Lfhu0ho