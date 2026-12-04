# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.task.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/core/task/tiinex.task.v1.schema.md)
  - Created At: 2026-12-04 23:20:30
  - Trace: [001-preserve-qualified-author-overwrite.trace.md](001-preserve-qualified-author-overwrite.trace.md)
  - Origin:
    - [relative](001-preserve-qualified-author-overwrite.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-04 23:22:59
  - Authors: Anchor (bounded session)
  - Summary: Destructive author overwrite — external report and independent reproduction
  - Status: ready/local

---

# Destructive author overwrite — external report and independent reproduction

## Supported Claim Or Question

- Supported Claim Or Question: Does the published Core common author path destroy existing qualified artifacts during overwrite preflight or rejected candidate qualification?
- Evidence Role: Consumer report plus independent static and executable baseline reproduction; priority high (local data-loss defect), not proof of permanent consumer loss.

## Provenance

- Known Source: [External consumer feedback](external-feedback.md); Core [f6f71779b97a7a8a8bce18b07146fed790db1e67](https://github.com/Tiinex/core/tree/f6f71779b97a7a8a8bce18b07146fed790db1e67), exact carried Git tree beaed1dcd39c01c9950cdcc394cd0a71b2192eeb matched remote master by read-only GitHub connector, common-author blob ae1c8d9ad3d1035fcfa821e6e5690f45aefd2d52.
- Preservation Basis: Exact supplied report bytes, complete source and carried runtime, test fixture and raw results held in owning Core Workspace. Entry point SHA-256 86e7eacfb5a507d29406860f02bd3f07e9cdfafe979c6dd95afb8602259ceb6b matches the report; qualified bootstrap payload SHA-256 3e5d8051ac7856e2e26712d6f24fbbfc6a69ac029fbc8991cf1a935853ca8783.
- Provenance Limits: Reported consumer incidents/restoration are third-party observations, not independently replayed against consumer files. Local Linux Node 22.16.0 disposable fixtures; package entrypoint hash is not alone proof of runtime identity.

## Evidence Material

- external-report
  - Material: [Verbatim report](external-feedback.md)
  - Material Kind: externally supplied feedback document
  - Description: Identifies successful and rejected overwrite destruction, expected controls and remediation boundary.
- red-reproduction
  - Material: [Source baseline](results/baseline-source.log), [carried portable baseline](results/baseline-portable.log), [regression fixture](../../../test/common-author-overwrite-integrity.test.mjs)
  - Material Kind: raw Node test runner logs and maintained test source
  - Description: Both source and exact received portable runtime fail five of six cases, pass ordinary overwrite/collision control. Successful preflight and validate-only return qualified-preflight but remove original; blocked overwrite/preflight and explicit keep-invalid blocked overwrite likewise remove original. Complete fixture inventory compares exact file bytes including continuation JSON; original fixture and incoming material remain separate.

## Preservation And Fidelity

- Preservation State: Verbatim report and raw baseline logs retained in Core; original complete carrier unchanged.
- Fidelity Notes: Test runner output includes actual byte comparison diffs; first malformed fixture attempt (explicit empty Parent) corrected before the captured meaningful baseline. No historical artifact altered.
- Known Losses: No consumer original backup bytes or independent consumer audit reproduction; no platform or power-failure tests yet.

## Interpretation Limits

- Does Not Prove: that every rejected candidate is destructive, permanent consumer loss, qualified repair, release acceptance, or independent semantic grounding.
- Must Not Be Treated As: a change to schema meanings, permission for remote mutation, or authorization to rely on existing unsafe overwrite mode.
- Not Yet Used As: final release or consumer acceptance.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-preserve-qualified-author-overwrite.trace.md](001-preserve-qualified-author-overwrite.trace.md)
  - Value: fHMGbaw8bcuqcxXf0H1tdXmhoFHK-fwUCnqh_BJwQ2E

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: jDh6UUXpZ6PvBS4qASyHXscKfQSI7S_npyH-agoamRg