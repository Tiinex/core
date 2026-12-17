# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-16 23:56:50
  - Trace: [001-1-2-1-chrome-collector-review-disposition.trace.md](001-1-2-1-chrome-collector-review-disposition.trace.md)
  - Origin:
    - [relative](001-1-2-1-chrome-collector-review-disposition.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-17 00:21:07
  - Authors: Anchor
  - Summary: Preserve requested paths and avoid generated export collisions
  - Status: ready/local

---

# Preserve requested paths and avoid generated export collisions

## Supported Claim Or Question
- Supported Claim Or Question: Does Core retain supported literal material paths, disclose any portability rename, and allocate unique export names without consuming a later original name?
- Evidence Role: Correction and executed regression of Chrome's C1 and C2 findings; C3 is excluded from this release slice.

## Provenance
- Known Source: [Chrome review disposition](001-1-2-1-chrome-collector-review-disposition.trace.md) and its original replay receipt; exact Core-002-2 source and the 340-member Capture fixture SHA-256 e19d507fe7c1e93b0f53f7aa48edc6d8b9898196a912eba49d09c564b05f0eac. Linux Node 22.16.0.
- Preservation Basis: Maintained archive intake and ordinary tree export, new regression cases and raw [Core validation receipt](001-3-core-validation.txt) and [focused receipt](001-3-focused.txt). The earlier Chrome proposal and original receipt are unchanged.
- Provenance Limits: ZIP and in-memory material paths, not a guarantee of extraction on every Windows filesystem; no installed-browser or App release test.

## Evidence Material
- path-fidelity
  - Material: [Archive adapter](../../../src/adapters/archive/archive.adapter.js), [tree export](../../../src/export/tree.bundle.js), [tests](../../../test/material-byte-roundtrip.test.mjs).
  - Material Kind: Source correction and executable regression.
  - Description: Preserve leading/trailing whitespace and literal # in local raw-material paths, rather than treating a filename as a URL. Archive path normalization is reported; export portability replacements (e.g. colon inside a component) carry original and output paths with degraded status. Absolute, drive and traversal paths are rejected. Reserve all requested output names before allocating duplicate suffixes; do not overwrite or drop later original names. Explicit workspace path variants and different material identities remain distinguishable. Existing ZIP validation checks the final names.
- execution
  - Material: [Focused](001-3-focused.txt) and [full validation](001-3-core-validation.txt).
  - Material Kind: Local test receipts.
  - Description: 27/27 focused and 984/984 full Core regression, including real Capture fixture, portable smoke and embedded bootstrap verification. Collision fixture reserves a.duplicate-1.bin and a.duplicate-2.bin before allocating a.duplicate-3.bin and a.duplicate-4.bin; verifies all five bytes. Path fixture verifies literal whitespace and #, reported colon rename and unsafe path rejection. Earlier 340-file byte-and-path roundtrip remains green.

## Preservation And Fidelity
- Preservation State: No prior artifact or source fixture overwritten. C1/C2 correction in existing Core mechanics; no new schema or Collector framework.
- Fidelity Notes: A ZIP name is not a promise of universal host filesystem portability. Renames produce a visible degraded result; current intentional logical projections remain supported. C3 (async material access) stays a separate future capability.
- Known Losses: No Windows extraction, browser-mounted App integration, or arbitrary archive-name encoding coverage claimed.

## Interpretation Limits
- Does Not Prove: Every platform-specific name can be written to disk, general Collector completion or release acceptance.
- Must Not Be Treated As: An authority to rename original user files or bypass existing qualification.

- Not Yet Used As: Human acceptance, published release or installed-host qualification.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-1-2-1-chrome-collector-review-disposition.trace.md](001-1-2-1-chrome-collector-review-disposition.trace.md)
  - Value: d2LILyh1ck90fBEJagVdIjSnxWmx939a5_A_PPo4dBI

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: TNZ2UayB0Dr2zJPZmoJO9uF7VYqPBVN3GePbyW_n930