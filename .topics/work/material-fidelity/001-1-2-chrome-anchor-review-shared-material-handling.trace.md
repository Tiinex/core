# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-16 23:24:11
  - Trace: [001-1-original-material-roundtrip-and-collector-reuse.trace.md](001-1-original-material-roundtrip-and-collector-reuse.trace.md)
  - Origin:
    - [relative](001-1-original-material-roundtrip-and-collector-reuse.trace.md)
- Current
  - Current Schema: [tiinex.handoff.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/coordination/handoff/tiinex.handoff.v1.schema.md)
  - Created At: 2026-12-16 23:25:05
  - Authors: Anchor
  - Summary: Chrome Anchor — review shared material handling
  - Status: ready/local

---

# Chrome Anchor — review shared material handling

## Handoff Parties

- Purpose: Let Chrome Anchor review and reuse the Core raw-material candidate while finishing Capture, and return the formal Collector proposal for joint review.
- From: Anchor
- From Kind: role
- From Reference: [Anchor Role](business::.topics/roles/001-1-anchor-role.trace.md)
- To: Chrome Anchor
- To Kind: party
- To Capacity: Anchor
- To Capacity Reference: [Anchor Role](business::.topics/roles/001-1-anchor-role.trace.md)
- Notes: The intended recipient is the existing bounded Chrome Anchor session identified by Sigma, not a new holder assignment or a transfer of Core ownership.

## Transfers

- chrome-material-review
  - Transfer Kind: work
  - Controlling Artifact: [Preserve original material in Core](001-preserve-original-material-in-core.trace.md)
  - Description: Inspect the carried Core candidate and Evidence. Compare its byte-reference, custody and exact-export helpers to Chrome's current acquisition, private storage and publication. Reuse where beneficial; if a host constraint prevents direct reuse, explain the gap rather than introduce a competing general contract. Continue Chrome-specific work in your own current Workspace, preserving your existing branches. Return the formal Collector proposal, relevant implementation evidence, golden fixture identity, known limitations and any release-blocking integration findings.
  - Boundary: This is review and bounded Chrome integration work, not permission to change shared Core or Docs semantics, replace your current Chrome sources, or publish a release. Core owns shared material/Collector mechanics; Chrome owns browser behavior. The full general Collector lifecycle need not be implemented before release. Independent Core audit and joint acceptance still precede release.

## Required Context

- core-task
  - Material: Core Task and its governing Business ancestry.
  - Material Reference: [Core Task](001-preserve-original-material-in-core.trace.md)
  - Purpose: Understand the bounded problem, desired result and owner boundaries.
  - Availability: available
- core-evidence
  - Material: Source links, API integration details, consumer report and actual qualification.
  - Material Reference: [Core Evidence](001-1-original-material-roundtrip-and-collector-reuse.trace.md)
  - Purpose: Inspect the exact API and test results, including what remains unverified.
  - Availability: available
- core-workspace
  - Material: Complete Core candidate.
  - Material Reference: [Core Workspace](../../.workspaces/tiinex-core.workspace.md)
  - Purpose: Review actual source; reconcile with your current dependency before integration.
  - Availability: available

## Reference Context

none

## Retained Responsibilities

- core-mechanics
  - Retained By: Anchor
  - Retained By Reference: [Anchor Role](business::.topics/roles/001-1-anchor-role.trace.md)
  - Responsibility: Shared material custody/access and Collector design, Site coordination, review of common contracts and independent Chrome release audit.
- sigma-acceptance
  - Retained By: Sigma
  - Retained By Reference: [Sigma Role](business::.topics/roles/001-4-sigma-role.trace.md)
  - Responsibility: Human review and landing of accepted source; live operator qualification when needed.

## Exclusions And Dependencies

- current-chrome-source
  - Kind: excluded-scope
  - Description: Your latest Chrome source is not carried here. Use your own qualified current Workspace; do not roll it back to this carrier's baseline.
- open-design
  - Kind: unresolved-dependency
  - Description: Persistent host custody, live browser verification, general placement/lineage generation and the formal Collector contract remain open. No compulsory new schema or lifecycle. A later partial observation must not remove earlier material. Capture into an existing repository should affect only the intended destination (normally .topics/conversations in Chrome), never unrelated files or Git state. Material identity, presentation, local integrity and provider-originality are separate.

## Completion Expectation

- Signal Kind: result
- Signal Meaning: Return the Collector proposal and your integration assessment, with exact source/evidence and any blockers, through the established Handoff convention. Distinguish changes needed before Chrome release from later generic evolution. Do not require Sigma to reconstruct the integration from detached patches.
- Return To: Anchor
- Return To Reference: [Anchor Role](business::.topics/roles/001-1-anchor-role.trace.md)

## Interpretation Limits

- Does Not Mean: Core has accepted a normative Collector contract, verified Chrome's live behavior or approved release.
- Must Not Be Used To Claim: Local hash proves provider-originality or that the Core Node transaction is already integrated in Chrome.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-1-original-material-roundtrip-and-collector-reuse.trace.md](001-1-original-material-roundtrip-and-collector-reuse.trace.md)
  - Value: 0f87-aDjZnCVezVI8wtpxJWsVtv_R-DrP-rnB5PPryI

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: _31WSK1jTnx4jkhpGdX1MIv7VVF3tMoe6ZKbpb8IO6U