# Continuity Context

- Envelope Schema: [tiinex.root.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/tiinex.root.v1.schema.md)
- Parent
  - Parent Schema: [tiinex.handoff.v1](https://github.com/Tiinex/docs/blob/302506f90537dc23d6f88ad0bd0bb9c97c6cf9f6/.topics/.schemas/coordination/handoff/tiinex.handoff.v1.schema.md)
  - Created At: 2026-12-16 23:25:05
  - Trace: [001-1-2-chrome-anchor-review-shared-material-handling.trace.md](001-1-2-chrome-anchor-review-shared-material-handling.trace.md)
  - Origin:
    - [relative](001-1-2-chrome-anchor-review-shared-material-handling.trace.md)
- Current
  - Current Schema: [tiinex.evidence.v1](https://github.com/Tiinex/docs/blob/9ef3c2caed38152b1948c93cb45c985786660d91/.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md)
  - Created At: 2026-12-16 23:56:50
  - Authors: Anchor
  - Why: Preserve the returned findings and release boundary in Core
  - Summary: Independent Chrome Collector review and Core disposition
  - Status: ready/local

---

# Chrome Collector review — Core disposition

## Supported Claim Or Question

- Supported Claim Or Question: Does the delivered Collector proposal fit Core ownership, and which audit findings or integration constraints require action before Chrome release?
- Evidence Role: Core's bounded independent review of Chrome's formal return, not final Chrome release acceptance or Core source landing.

## Provenance

- Known Source: Chrome carrier `tiinex-chrome-005-1-1-1-1-1-1-1-1-1-1-1-anchor-to-sigma.handoff-package.zip`, selected Core route `001-3-1-2-handoff-pointer.trace.md`, 17 qualified Workspaces. Exact embedded Core-002 carrier matches the original SHA-256 `7da0ea43edf6a054025bb5d0e98b5ffd93a97771ceda2312a547d32d8124702f`. All 576 carried Core source/test members compared equal before replay (two audit-only scripts were added to disposable scratch and then removed).
- Preservation Basis: [Original proposal](001-1-2-1-chrome-collector-proposal.md), [independent roundtrip and findings replay](001-1-2-1-material-replay.txt), [scoped bridge replay](001-1-2-1-bridge-replay.txt), [targeted Chrome test receipt](001-1-2-1-chrome-targeted.txt). Original Chrome carrier remains the recovery source for raw fixtures and full audit evidence; no live capture payload duplicated in Core.
- Provenance Limits: Linux Node 22.16.0, local source and test composition. No installed-browser or Windows release qualification. Broad Chrome run interrupted after 153 reported test outcomes (152 pass, one missing generated dist dependency); targeted rerun passed 39/39, including boundary checks and populated-project coexistence. Not a clean full regression. Chrome reported 321/321 in its own composition.

## Evidence Material

- roundtrip
  - Material: [Replay](001-1-2-1-material-replay.txt) and [bridge](001-1-2-1-bridge-replay.txt).
  - Material Kind: Exact local execution receipts.
  - Description: 46/46 Chrome, 10/10 neutral and 340/340 original Capture paths and bytes preserved; 56/56 Chrome WebCrypto receipts matched scoped Core references, missing or altered bytes rejected. C1 silent path normalization and C2 generated collision reproduced; C3 synchronous reader rejects Promise result as expected.
- coexistence
  - Material: [Targeted Chrome tests](001-1-2-1-chrome-targeted.txt).
  - Material Kind: Source test result and source review.
  - Description: 39/39 including foreign project byte preservation, foreign descriptor rejection, replacement conflict behavior, explicit non-linear reply parent, recovery and host boundary. This does not prove arbitrary existing Workspace adoption or race-free browser filesystem writes.

## Preservation And Fidelity

- Preservation State: Keep the exact received proposal and independent receipts under the owning Core work lineage. Source identity and provider-originality remain separate. No product code or normative schema changed in this review.
- Fidelity Notes: Accept seven invariants as design principles and composable capabilities, not a compulsory lifecycle or new schema. C1 is a Core fidelity defect: retain legal exact archive paths where supported, otherwise explicitly disposition transformation; never claim unchanged complete export after silent renaming. C2 is a Core export defect: prevent generated collisions or report blocked before manufacture. Existing ZIP inspection rejects duplicate output; no silent loss established. Core owns both, not Chrome. C3 is additive future evolution, not a current API defect. Retain async Chrome custody; no forced migration or synchronous whole-archive copy. Scope complete-export claims to the tested path; if Chrome uses the affected Core exporter for exact-path output, fix/qualify C1/C2 first. No Chrome blocker solely from these unused paths.
- Known Losses: No browser-native custody, installed host permissions, attachment association or end-to-end App/VS Code/browser qualification here. Full adoption of foreign definitions and arbitrary managed-root content remains open; safe refusal is acceptable for the initial scope if disclosed. No protection claim against concurrent external noncooperating writers.

## Interpretation Limits

- Does Not Prove: Release readiness, provider-original bytes, complete native acquisition, full foreign Workspace adoption or completion of the Core Task.
- Must Not Be Treated As: A requirement for Chrome to wait for generic Collector implementation or repeat intermediate coordination. Chrome may independently continue host-specific work and Sigma's exploratory test. Return at a material shared-contract conflict or release candidate; ordinary progress needs no Core reply. Final independent audit and joint release acceptance remain required.
- Not Yet Used As: Chrome release approval, Core source landing or adoption of a normative Collector contract.

---

# Continuity Integrity

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: [001-1-2-chrome-anchor-review-shared-material-handling.trace.md](001-1-2-chrome-anchor-review-shared-material-handling.trace.md)
  - Value: _31WSK1jTnx4jkhpGdX1MIv7VVF3tMoe6ZKbpb8IO6U

- [sha256-base64url-c14n-v2](https://github.com/Tiinex/docs/blob/3988951208eb9a8926e84ab42625d4b42fa00c2d/.topics/.validators/sha256-base64url-c14n-v2.validator.md)
  - Towards: self
  - Value: d2LILyh1ck90fBEJagVdIjSnxWmx939a5_A_PPo4dBI