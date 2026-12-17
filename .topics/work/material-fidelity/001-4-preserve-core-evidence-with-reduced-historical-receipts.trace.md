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
  - Created At: 2026-12-17 20:25:29
  - Authors: Anchor
  - Summary: Pre-commit evidence compaction without removing lineage
  - Status: ready/local

---

# Preserve Core evidence with reduced historical receipts

## Supported Claim Or Question
- Supported Claim Or Question: Can the existing release evidence be retained in Git without storing repetitive raw diagnostic output?
- Evidence Role: Stage 1 pre-commit evidence material compaction under existing work; not hard lineage reduction or new test execution.

## Provenance
- Known Source: Previous qualified carrier tiinex-core-002-2-1-1-1-1-1-1-1-1-1-anchor-to-sigma.handoff-package.zip, SHA-256 a5f8238ba03bf671428325711c1c2801d8683203dc61d0d12d70c4f80bb58642. Sigma explicitly requested simple pre-commit compaction before hard lineage reduction.
- Preservation Basis: Exact original carried member bytes verified against qualified predecessor archive SHA-256. GitHub master lookups for each selected Core receipt returned not found. The exact predecessor is retained by Sigma outside Git; each reduced receipt records carrier, inner archive and original member path, size and SHA-256.
- Provenance Limits: Remote master observation is not a full historical blob reachability or staged Git inventory. No claim that these bytes never existed in any Git history.

## Evidence Material
- reduced-receipts
  - Material: [001-1-core-regression.txt](001-1-core-regression.txt) (253479 → 1039 bytes); [001-3-core-validation.txt](001-3-core-validation.txt) (255410 → 2220 bytes); [001-1-2-1-chrome-targeted.txt](001-1-2-1-chrome-targeted.txt) (9526 → 927 bytes).
  - Material Kind: Reduced historical test receipts with original identity and retained exact command/final summary.
  - Description: 3 files reduced from 518415 to 4186 bytes, avoiding 514229 uncompressed bytes in the candidate. Routine successful case listings omitted, final counts and subsequent command outcomes preserved. No new Core product source or fixtures changed. Prior Evidence and Task artifacts are unchanged; their material links remain valid but now resolve to explicitly marked reduced receipts. Recover exact original raw logs from the named predecessor when needed. The historical tests are not rerun by receipt compaction.

## Preservation And Fidelity
- Preservation State: No lineage artifact or raw input fixture removed. Already published logs left for the separately authorized next stage. No new binary material.
- Fidelity Notes: Reduced receipts are not byte-identical to originals and do not assert fresh execution. No semantic change in the prior verdicts.
- Known Losses: Detailed routine passing cases absent from the current tree; exact original remains available through the identified predecessor outside Git. Actual Git growth depends on staged scope and compression.

## Interpretation Limits
- Does Not Prove: Full registry qualification, historical Git quota usage, or completion of hard lineage reduction.
- Must Not Be Treated As: Authorization to rewrite history or delete source archives.
- Not Yet Used As: Publication acceptance.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-preserve-original-material-in-core.trace.md](001-preserve-original-material-in-core.trace.md)
  - Value: 67qqYpzLraBE4p7KKAWUA_Ys0UlsqbpKaVOd7L-W5Ss

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: -rFo6nggMaCnGHP10r8SH4z0xdFbB7v_QQr7dk9zLdA