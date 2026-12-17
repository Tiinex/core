# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-05 19:14:07
  - Trace: [001-2-author-overwrite-parent-retention-regression.trace.md](001-2-author-overwrite-parent-retention-regression.trace.md)
  - Origin:
    - [relative](001-2-author-overwrite-parent-retention-regression.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-17 20:56:27
  - Authors: Anchor
  - Summary: Retain Parent preservation validation with immutable raw-log recovery
  - Status: ready/local

---

# Retain Parent preservation validation with immutable raw-log recovery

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
  - Description: 217178 bytes reduced to 2295 bytes. Earlier Evidence referring to raw logs describes the historical state; the current local members are labeled reduced receipts.
  - [full-validate.txt](results/full-validate.txt) — 217178 → 2295 bytes; [original](https://github.com/Tiinex/core/blob/60b5a3f6f9e491d033c2fbd6d9561017ca1d11fc/.topics/work/author-overwrite-parent-retention/results/full-validate.txt); SHA-256 `59906cb451b1aae0c781f98bc8ac2be5c7d8a6d1a45b66f54d90ca0f8dc12b62`.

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
  - Towards: [001-2-author-overwrite-parent-retention-regression.trace.md](001-2-author-overwrite-parent-retention-regression.trace.md)
  - Value: _m5a-_1DcaoNukT16T4siuC_cpEIpSXAFgGq5nrI0Ic

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: QrtA-HV6XPBzxmvz7kzL1XVknPQubVmYsfZ36xPL2VM